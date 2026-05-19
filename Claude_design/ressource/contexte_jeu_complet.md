# Pokénclos — Contexte complet du jeu

Document de référence pour toute personne découvrant le projet. Couvre le concept, toutes les écrans, toutes les mécaniques de jeu, et l'architecture technique.

---

## 1. Concept général

Pokénclos est un **jeu idle Pokémon sans combat**. Le joueur :
1. Explore des **biomes** pour capturer des Pokémon via des pièges/appâts
2. Élève ses Pokémon dans un **enclos** en gérant leur faim, soif, bonheur et santé
3. Récolte des **ressources** produites passivement par ses Pokémon
4. **Crafte** des objets (appâts, Pokéballs, équipements d'élevage) depuis ces ressources
5. Débloque des **technologies** pour améliorer ses capacités

Il n'y a pas de combat. Le jeu tourne de façon continue — un ticker s'exécute toutes les 3 secondes et fait évoluer l'état du jeu (dégradation des jauges, production de ressources, éclosion d'œufs).

---

## 2. Écran de chargement (`/` — `app/page.tsx`)

### Ce qui se passe
Au premier chargement (ou après un rechargement de page), un écran de chargement précharge les assets :
- **Phase sprites** : 151 sprites Pokémon Gen 1 chargés en parallèle via `new Image()`
- **Phase audio** : 20 cris Pokémon communs + pistes musicales via `fetch(..., {cache: 'force-cache'})`
- **Durée minimale** : 1200ms même si tout est en cache

### Interface
- Pokéball animée (CSS `pokeball-shake` pendant le chargement, `pokeball-open` à la fin)
- Barre de progression avec compteur `N/151`
- Défilement des sprites récents chargés (7 miniatures)
- Bouton **"▶ Jouer"** qui apparaît quand tout est prêt — ce clic débloque l'autoplay navigateur pour la musique

### Optimisation
`_assetsLoaded` (variable module-level) passe à `true` après la première fois — les navigations suivantes vers `/` sautent l'écran de chargement.

---

## 3. Page de connexion (`/` après chargement — `app/page.tsx`)

### Deux états possibles
**Si aucun dresseur** → formulaire de connexion :
- Champ nom du dresseur
- Sélection du Pokémon starter parmi : Bulbizarre (1), Salamèche (4), Carapuce (7), Pikachu (25), Évoli (133)
- Clic "Commencer l'aventure" → crée le dresseur, attribution du starter dans l'élevage

**Si dresseur existant** (`WelcomeBack`) → écran de retour :
- Sprite flottant du starter
- Message "Bon retour, [Nom]"
- Récompense de connexion journalière (streak J1→J7) avec ressources bonus
- Bouton "Reprendre" → redirige vers `/biomes`
- Bouton "Recommencer" → `resetGame()` avec confirmation (efface toutes les données)

### Données créées lors du login
```
trainer: { name, starter, xp: 0, level: 1 }
inventory: 20× pokeball + 10× superball + 5× hyperball + 20× oran + 20× water + 3× leaf
elevage: [starter avec faim/soif/bonheur/sante = 100]
```

---

## 4. Shell (navigation persistante — `components/shell.tsx`)

Le Shell entoure toutes les pages authentifiées. Il contient :

### Header
- Logo "Pokénclos" (lien vers `/biomes`)
- Icône Pokédex SVG + compteur "X/151 capturés" (basé sur espèces dans élevage + vendues + vues)
- Inventaire Pokéballs : 6 icônes colorées `BallIcon` avec leur quantité (opacité 0.3 si count=0)
- Barre XP + niveau du dresseur + texte "X XP → niv. N+1"
- Bouton 🎵 musique (toggle `pk:musicMuted`)
- Bouton 🔊/🔇 effets sonores (toggle `pk:soundMuted`)
- Bouton Déconnexion (avec confirmation)

### Navigation
5 onglets : Biomes · Élevage · Craft · Recherche · (Pokédex futur)

L'icône Élevage est un SVG de clôture (`FenceIcon`), pas un emoji.

### Toasts de drop
En bas à droite, pile de maximum 4 toasts de notification :
- Ressource produite par un Pokémon : `🪨 +2 Éclat de pierre · Rattata`
- Capture réussie : sprite Pokémon + nom
- Vente Pokémon : sprite + XP gagnée
- XP / level-up
- Chaque toast dure 3.4 secondes (CSS `toastShow`) puis expire via `expiresAt` timestamp

### Overlay de navigation
Quand le joueur clique sur un lien de navigation, un overlay semi-transparent "Chargement…" s'affiche pendant la transition Next.js (max 30s timeout).

---

## 5. Hub des biomes (`/biomes` — `app/biomes/page.tsx`)

### Vue d'ensemble
Grille de 6 biomes visibles (les 10 existent mais certains sont locked). Chaque carte biome affiche :
- Nom du biome + description météo/types
- Miniatures des derniers Pokémon capturés (max 6 sprites 30px) + pill "+N" si plus
- Pill "Niveau requis" si verrouillé
- Pill "Appât actif" si un appât est en cours dans ce biome
- Compteur de Pokémon vus dans le biome

### Verrouillage des biomes
- Par niveau du dresseur (shore: niv.4, coast: niv.8, etc.)
- Par technologie : Clairière Sauvage nécessite tech EX-1, Caverne de Mica nécessite EX-4

---

## 6. Intérieur d'un biome (`/biomes/[slug]` — `app/biomes/[slug]/page.tsx`)

### Terrain de jeu
Zone principale avec background coloré selon le biome. Des Pokémon **spawnt et bougent** dans cette zone :
- Positions aléatoires avec contrainte `farEnough()` (espacement min 20% en X ou 20% en Y)
- Sprites en couleur (pas de silhouettes) avec animation `pokemonAppear`
- Nom visible uniquement au survol (état `hoveredKey`)
- Clic sur un Pokémon → navigate vers `/biomes/[slug]/capture?target=ID`
- Nouveaux Pokémon apparaissent toutes les quelques secondes, les anciens disparaissent

### Panneau latéral
- Météo actuelle + heure du jeu
- Indicateur de confiance du biome (décroît à chaque capture ratée)
- **Sélecteur d'appât** : liste les appâts disponibles en inventaire, bouton "Activer" consomme 1 unité, lance un timer 30 min
- Countdown de l'appât actif si activé
- Liste des Pokémon du biome (codex) avec statuts vu/capturé

### Logique de spawn
`seedSpawns()` génère 3–5 Pokémon aléatoires du biome au chargement de la page (en excluant le Pokémon qui vient d'être capturé si `?captured=ID` est dans l'URL). Un interval fait tourner les Pokémon.

---

## 7. Écran de capture (`/biomes/[slug]/capture` — `app/biomes/[slug]/capture/page.tsx`)

### Flux de jeu
1. Le joueur voit le Pokémon cible (sprite, nom, types, rareté, taux de capture de base)
2. Il sélectionne une Pokéball parmi celles disponibles
3. Il voit les appâts actifs et leur bonus
4. Il clique "Lancer !" → animation de lancer (700ms, `throw-ball`)
5. Résultat :
   - **Succès** : flash vert + son `playCaptureSuccess()` + redirection vers le biome avec `?captured=ID`
   - **Échec** : Pokémon secoue (`poke-shake`) + flash rouge + son `playCaptureFail()` — le Pokémon reste

### Formule de capture
```
taux = pokemon.captureRate / 255
     × ball.mult
     × baitMult (si appât actif)
     × techBonus (CA-1 : +10%, CA-3 : +20% la nuit)
```

### Cas spéciaux
- **Enclos plein** : overlay d'échange apparaît — le joueur sélectionne quel Pokémon de son élevage libérer pour accueillir le nouveau
  - Bouton "Confirmer l'échange" devient "⏳ Échange…" après le premier clic (protection double-clic)
  - Chaque Pokémon de l'élevage affiché avec son sprite `<PokeSprite>`
- **Chrono Ball** : affiche dynamiquement le multiplicateur actuel basé sur le temps d'attente

### Balls spéciales
- **Nuit Ball** : ×3.0 entre 20h–6h, ×1.0 le reste du temps
- **Chrono Ball** : ×1.0 + 0.1× par minute écoulée depuis l'arrivée sur la page, max ×4.0
- **Flore Ball** : ×2.5 en biome Forêt ou Prairie uniquement

---

## 8. Élevage (`/elevage` — `app/elevage/page.tsx`)

### Vue d'ensemble
Grille des Pokémon en élevage. Chaque carte Pokémon affiche :
- Sprite + nom + types
- **4 jauges** : Faim 🫐, Soif 💧, Bonheur ❤️, Santé ❤️‍🩹
- Indicateur du prochain drop (ressource + countdown)
- Genre (M/F/N) et statut de reproduction
- Boutons "Nourrir" et "Abreuver" individuels

### Actions globales
- **"🫐 Nourrir tous"** + indicateur `×N` (quantité d'oran disponible) — `suppressHydrationWarning`
- **"💧 Abreuver tous"** + indicateur `×N` (quantité d'eau disponible) — `suppressHydrationWarning`
- Nourrir/abreuver bloqué si jauge ≥ 95%
- Sons : `playFeed()` et `playWater()` sur chaque action

### Gestion de l'enclos
- Capacité de base : 12 places
- Extension : +6 places par extension, coût progressif en `stone` + `nut` + `silk`
- Bouton "Étendre l'enclos" avec coût affiché

### Reproduction
- Nécessite tech EL-2
- Sélectionner deux Pokémon compatibles → œuf créé
- Cooldown 4h par Pokémon
- Éclosion 2h (réduite par EL-3)
- Tech EL-4 : 5% de chance de forme rare

### Vente
- Bouton "Vendre" sur chaque carte
- Génère de l'XP calculée via `xpFromSell(captureRate)`
- Toast de confirmation avec sprite + XP gagnée
- Le Pokémon vendu est ajouté à `soldIds` (compte pour le Pokédex)

---

## 9. Mécanique d'élevage (ticker — `lib/game-context.tsx`)

Le ticker s'exécute toutes les **3 secondes** (`TICK_MS = 3000`, `TICK_SECS = 3`).

### Décroissance des jauges (par tick)
- **Faim** : -0.5% × TICK_SECS (configurable via tech EL-1 : -30%)
- **Soif** : -0.7% × TICK_SECS (configurable via tech EL-1 : -30%)
- **Bonheur** :
  - Monte vers `min(faim, soif)` si les deux sont saines
  - Descend fortement si faim=0 OU soif=0
  - Bonus ×1.5 si les deux < 30% (stress)
  - État "traumatisé" 5 min si bonheur < 10% (récupération ÷2)
- **Santé** : décroît si faim=0 ET soif=0 ; le **starter est immortel** (santé ne passe jamais sous 1)

### Production de ressources
Chaque Pokémon a un timer `drop.t` (secondes). Quand il atteint 0 :
- Ressource produite selon `dropResource` du Pokémon
- Quantité selon rareté (légendaire ×5, very_common ×1)
- Multiplicateur de bonheur : ×1.5 si ≥80%, ×1.0 si ≥50%, ×0.6 si ≥20%, ×0.2 si <20%
- Tech EL-5 : +1 ressource si bonheur ≥ 80%
- Timer réinitialisé : 5–15 min selon bonheur (×10 si sante=0)
- Toast de drop créé

### Mort
Si `sante = 0` et pas `isStarter` : le Pokémon est retiré de l'élevage après un délai.

---

## 10. Craft (`/craft` — `app/craft/page.tsx`)

### Interface
- Onglets par catégorie : Appâts · Balls · Élevage
- Chaque recette affiche ses ingrédients (avec quantités possédées vs requises), l'output et l'effet
- Bouton "Crafter" : désactivé si ingrédients insuffisants ou recette verrouillée
- Animation `craft-ring` (anneau vert pulsant) sur la carte au succès
- Son `playCraft()` au succès
- XP gagnée = `floor(totalIngrédients × 0.5)`, min 1

### Recettes verrouillées
Certaines recettes nécessitent une tech (ex. Hyper Ball nécessite CA-1). La tech doit être débloquée d'abord.

---

## 11. Arbre de technologies (`/tech` — `app/tech/page.tsx`)

### Interface
Graphe SVG avec 22 nœuds positionnés en 4 branches :
- **Exploration** (bleu, haut-gauche) : biomes, pièges, confiance
- **Élevage** (vert, haut-droit) : jauges, reproduction, drops
- **Capture** (terracotta, bas-gauche) : taux, balls spéciales, météo
- **Craft** (ambre, bas-droit) : recettes, coûts, distillation

### Interaction
- Survol d'un nœud → affiche le détail dans le panneau droit (label, effet, coût, prérequis, statut)
- **Double-clic** sur un nœud disponible → débloque la tech (`unlockTech`) + son `playTechUnlock()`
- Bouton "Débloquer" dans le panneau détail (même action, single-click)
- Points de tech (✦) : gagnés avec les niveaux, l'XP venant des captures/ventes/craft

### États des nœuds
- `on` : acquis (fond coloré, "✓ acquis")
- `avail` : disponible (prérequis satisfaits + points suffisants, animation `glow`)
- `lock` : verrouillé (prérequis manquants ou points insuffisants, curseur `not-allowed`)

---

## 12. Système de progression (XP / niveaux)

### Gain d'XP
| Action | XP gagnée |
|--------|-----------|
| Capture réussie | `floor(255 / captureRate × 10)` |
| Vente Pokémon | `floor(255 / captureRate × 5)` |
| Craft | `floor(totalIngrédients × 0.5)` (min 1) |
| Biome complet (tous vus) | bonus fixe |

### Paliers de niveau
`xpToNextLevel(level) = level × 100`

Chaque passage de niveau :
- Toast level-up (bas-droite 2500ms)
- Son `playLevelUp()`
- +1 point de tech

### Points de tech
Démarrent à 0. Gagnés avec les niveaux. Affichés en haut de `/tech`.

---

## 13. Système de confiance des biomes

Chaque biome a un taux de confiance `biomeTrust` (0–100, commence à 50).

- Décroît de 5 par capture **ratée** dans ce biome (`decreaseBiomeTrust`)
- Certaines techs (EX-5 "Confiance lente") réduisent la décroissance de 50%
- Impact gameplay : affecte les taux d'apparition (logique à compléter dans les futures versions)

---

## 14. Système d'appât

**Deux systèmes distincts** (légèrement incohérents — bug connu V7-bait) :

### Appât global du biome (hub)
- Sélectionné dans le panneau latéral du biome intérieur
- Consomme 1 unité à l'activation
- Timer 30 min avec countdown visible
- Stocké dans `activeBait: {id, expiresAt}` (localStorage `pk:activeBait`)
- Affecte les spawns du biome (types attirés)

### Appât au lancer (page capture)
- Multiplicateur de taux de capture (voir `BAIT_CAPTURE_MULT`)
- Pris en compte dans la formule de capture si un appât est actif

---

## 15. Musique et sons

### Effets sonores (`lib/audio.ts`)
Tous générés procéduralement via Web Audio API (pas de fichiers) :
| Fonction | Déclencheur |
|----------|------------|
| `playLevelUp()` | Passage de niveau |
| `playButtonClick()` | Clics UI |
| `playFeed()` | Nourrir |
| `playWater()` | Abreuver |
| `playCraft()` | Craft réussi |
| `playTechUnlock()` | Tech débloquée |
| `playCaptureSuccess()` | Capture réussie |
| `playCaptureFail()` | Capture ratée |
| `playPokemonCry(id)` | Entrée page capture (cri depuis `/api/cry/[id]`) |

Toggle mute via `toggleSfxMuted()` — persisté en `pk:soundMuted`.

### Musique d'ambiance (`lib/music.ts`)
Mapping page → fichier OGG dans `public/music/` :
- `/` → `hub.ogg`
- `/biomes` → `biomes_hub.ogg`
- `/biomes/[slug]` → `biome_[slug].ogg`
- `/elevage` → `elevage.ogg`
- `/craft` → `craft.ogg`
- `/tech` → `tech.ogg`

**Les fichiers OGG ne sont pas encore fournis** — bug connu V11-music. L'autoplay est débloqué par le clic "▶ Jouer" sur l'écran de chargement.

---

## 16. Architecture technique

### Stack
- **Next.js 16.2.4** App Router — version custom avec breaking changes (lire `node_modules/next/dist/docs/` avant de toucher au routing)
- **TypeScript strict** — 0 erreur de build à maintenir
- **CSS custom variables** — pas de Tailwind config, variables dans `app/globals.css`
- Pas de `next/image` — `<img>` standard partout

### Fichiers clés
```
lib/data.ts          — toutes les constantes (POKEDEX, BIOMES, RECIPES, TECH_NODES, etc.)
lib/game-context.tsx — GameProvider + useGame() hook (tout l'état du jeu)
lib/audio.ts         — effets sonores procéduraux
lib/music.ts         — player musique d'ambiance avec fade
hooks/useAuthGuard.ts — redirige vers / si trainer est null
components/shell.tsx  — Shell (header + nav + toasts)
components/ui.tsx     — composants atomiques (PokeSprite, TypeChip, Gauge, BallIcon…)
app/globals.css      — tokens CSS + classes utilitaires + keyframes
```

### État du jeu (localStorage)
| Clé | Contenu |
|-----|---------|
| `pk:trainer` | `{name, starter, xp, level}` |
| `pk:inventory` | `{balls, resources}` |
| `pk:elevage` | `ElevageEntry[]` |
| `pk:eggs` | `Egg[]` |
| `pk:activeBait` | `{id, expiresAt} | null` |
| `pk:dexFound` | `Record<biomeId, pokemonId[]>` |
| `pk:techPoints` | number |
| `pk:techState` | `Record<nodeId, 'on'>` |
| `pk:penExtensions` | number |
| `pk:biomeTrust` | `Record<biomeId, number>` |
| `pk:soldIds` | `number[]` |
| `pk:soundMuted` | `'true' | 'false'` |
| `pk:musicMuted` | `'true' | 'false'` |
| `pk:lastLoginDate` | date string |
| `pk:loginStreak` | number |

### Hydration SSR
Problème architectural connu : `trainer` est lu depuis localStorage dans le `useState()` initializer → serveur rend `null`, client rend la vraie valeur. Les mismatches "récupérables" sont acceptés. Les mismatches sur des feuilles spécifiques (techPoints, oranLeft, waterLeft) sont résolus avec `suppressHydrationWarning`.

### Performance
- Ticker 3s (au lieu de 1s) → 3× moins de re-renders
- `GameProvider` : toutes les actions en `useCallback`, état lu via `useRef` pour éviter les dépendances, `value` du contexte en `useMemo`
- `getCapturedSpecies` en `useMemo([elevage, soldIds])`
- `dexCount` en `useMemo([dexFound, elevage])`
- `LagOverlay` : mesure delta RAF, manipulation DOM directe (pas de setState)

---

## 17. Conventions à respecter

- Toutes les pages sont `'use client'` + wrappées dans `<Shell>`
- Appeler `useAuthGuard()` en tête de chaque page protégée
- Imports : `@/lib/data`, `@/lib/game-context`, `@/components/ui`, `@/components/shell`
- Styles : inline pour le spécifique, classes CSS globals pour le réutilisable
- Sprites : `<PokeSprite id={n} size={px} />` avec fallback `onError` (voir `components/ui.tsx`)
- Pas de commentaires sauf si le WHY est non-obvie
- Build `npm run build` doit passer 0 erreur TypeScript strict avant chaque commit

---

## 18. Bugs connus (état au 15 mai 2026)

| ID | Description |
|----|-------------|
| V11-music | Fichiers OGG absents de `public/music/` — musique silencieuse |
| V7-bait | Deux systèmes d'appât indépendants (hub biome ≠ multiplicateur capture) |
| Hydration Shell | Mismatches SSR récupérables sur trainer (limite architecturale acceptée) |
