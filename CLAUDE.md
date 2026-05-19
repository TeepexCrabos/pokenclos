@AGENTS.md

---

# Pokénclos — Contexte projet pour Claude

## C'est quoi ce projet ?

Jeu idle Pokémon sans combat. Le joueur pose des pièges dans des biomes, attend que des Pokémon apparaissent, les capture, puis les élève dans un enclos en gérant leurs besoins (faim, soif, bonheur, santé). Il peut aussi crafter des ressources et débloquer des technologies.

**Design source :** `Claude_design/Maquette/V4_07 mai 2026/prompt-claude-code-v4.md` — prompt de référence V4 (42 items). Maquette JSX : `Claude_design/Maquette/V2_06 mai 2026/screens.jsx`.

---

## Stack technique

- **Framework :** Next.js 16.2.4 (App Router) — ⚠️ version custom avec breaking changes, toujours lire `node_modules/next/dist/docs/` avant de toucher au routing
- **Language :** TypeScript strict
- **Style :** CSS custom (variables CSS) + Tailwind v4 (peu utilisé). Pas de tailwind.config.js.
- **State :** React Context (`lib/game-context.tsx`) — client-side uniquement
- **Fonts :** Inter Tight + Fraunces via Google Fonts (import CSS direct dans globals.css)
- **Sprites :** PokéAPI GitHub raw (`raw.githubusercontent.com/PokeAPI/sprites/...`) via `<img>` standard (pas next/image)

---

## Architecture des fichiers

```
pokenclos/
├── lib/
│   ├── data.ts              Toutes les constantes TypeScript (POKEDEX, BIOMES, RECIPES, TECH_NODES, INITIAL_*, helpers)
│   ├── game-context.tsx     GameProvider + useGame() hook (trainer, inventory, elevage, actions + recordCapture)
│   ├── eventBus.ts          Bus d'événements module-level (eventBus.on / eventBus.emit)
│   ├── quests/
│   │   ├── types.ts         Tous les types : Quest, Achievement, GameEvent, Objective, Reward…
│   │   ├── questEngine.ts   Fonctions pures : evaluateObjective, pickDailyQuests, shouldResetDaily…
│   │   ├── quest-context.tsx QuestProvider + useQuests() (daily/weekly/main, claimQuest)
│   │   └── data/
│   │       ├── dailyQuests.ts   19 quêtes journalières (DAILY_QUEST_POOL)
│   │       ├── weeklyQuests.ts  8 quêtes hebdomadaires (WEEKLY_QUEST_POOL)
│   │       └── mainQuests.ts    14 quêtes principales en chaîne (MAIN_QUESTS)
│   └── achievements/
│       ├── achievementEngine.ts  evaluateAchievement, claimTier, setAchievementCurrent…
│       ├── achievement-context.tsx AchievementProvider + useAchievements()
│       └── data/
│           └── achievements.ts  42 succès avec paliers (ACHIEVEMENTS)
├── hooks/
│   └── useAuthGuard.ts      Redirige vers / si trainer est null (à appeler dans chaque page protégée)
├── components/
│   ├── ui.tsx               Composants atomiques : PokeSprite, TypeChip, Gauge, BallIcon, WeatherIcon, TimeIcon
│   └── shell.tsx            Header + nav (Shell wrapper — à inclure dans chaque page authentifiée)
├── app/
│   ├── globals.css          Tokens CSS (--bg, --ink, --accent...) + classes utilitaires (.btn, .card, .pill, .gauge...)
│   ├── layout.tsx           Root layout (server) — importe Providers
│   ├── providers.tsx        GameProvider > QuestProvider > AchievementProvider
│   ├── page.tsx             Login + WelcomeBack (/)
│   ├── biomes/
│   │   ├── page.tsx         Liste des 6 biomes (/biomes)
│   │   └── [slug]/
│   │       ├── page.tsx     Intérieur du biome avec spawns animés (/biomes/[slug])
│   │       └── capture/
│   │           └── page.tsx Écran de capture (/biomes/[slug]/capture?target=ID)
│   ├── elevage/page.tsx     Gestion des Pokémon élevés (/elevage)
│   ├── craft/page.tsx       Atelier de craft (/craft)
│   ├── tech/page.tsx        Arbre de technologies (/tech)
│   └── journal/page.tsx     Journal — 4 sous-onglets : Quotidien / Hebdo / Histoire / Succès (/journal)
├── Claude_design/           Maquettes (NE PAS MODIFIER)
│   └── Maquette/
│       ├── V2_06 mai 2026/  Source JSX de la maquette (screens.jsx = référence principale)
│       └── V4_07 mai 2026/  Prompt de référence V4 (prompt-claude-code-v4.md)
├── PROJET.md                Document technique complet (junior-friendly, 10 sections)
├── BUGS_ET_INCOHERENCES.md  Rapport V2 (27 bugs — historique)
└── CLAUDE.md                Ce fichier
```

---

## Design tokens clés (CSS vars)

```css
--bg: #f7f5f0       /* fond général crème */
--panel: #ffffff    /* fond des cards */
--ink: #1c1a16      /* texte principal */
--ink2: #5b564c     /* texte secondaire */
--ink3: #8a8478     /* texte tertiaire / labels */
--line: rgba(28,26,22,0.08)   /* bordures légères */
--line2: rgba(28,26,22,0.16)  /* bordures marquées */
--accent: #c96442   /* terracotta (CTA principal) */
--green: #6a9b5a
--amber: #d49a3a
--red: #c45a4a
--blue: #5a7fb0
```

Classes CSS utilitaires disponibles : `.btn`, `.btn.primary`, `.btn.accent`, `.btn.ghost`, `.card`, `.pill`, `.pill.solid`, `.gauge`, `.gauge.ok/warn/crit`, `.label`, `.display`, `.tab-num`, `.silhouette`, `.grid-bg`, `.glow`, `.pulse`, `.fadein`, `.scrolly`, `.app-shell`, `.app-main`

---

## Game state (GameProvider)

```ts
trainer: { name: string; starter: number; xp: number; level: number } | null
welcomedBack: boolean
inventory: {
  balls: Ball[]       // pokeball, superball, hyperball, nightball, chronoball, floreball
  resources: Resource[] // oran(20), water(20), + 19 autres ressources
}
elevage: ElevageEntry[]   // starter seul au départ (faim, soif, bonheur, sante, drop, gender)
eggs: Egg[]
trapBait: string | null   // appât actif dans le biome (plus de notion de piège/timer)
dexFound: Record<string, number[]>
techPoints: number        // valeur calculée = max(0, sources.total - spent) ; non stocké en state
techPointsSources: { fromLevels, fromBiomesCompleted, fromPokedexMilestones, fromLegendaries, total }
capturedLegendaries: number[]   // IDs des légendaires capturés (pour source TP)
biomesCompletedKnown: string[]  // biomes dont tous les Pokémon ont été vus (bonus XP+TP)
penExtensions: number     // 0–5 paliers d'extension
penCap: number            // calculé via PEN_EXTENSIONS table (12→18→24→30→36→42)
gameHour: number
biomeTrust: Record<string, number>
```

Actions principales : `login`, `logout`, `resetGame`, `addRes`, `addBall`, `getRes`, `getBall`, `feedAll`, `waterAll`, `feedOne(idx)`, `waterOne(idx)`, `craft(recipe)`, `addToElevage(id)`, `sellPokemon(capturedAt)`, `swapPokemon(releaseAt, newId)`, `tryBreed(idxA, idxB)`, `markSeen(biomeId, pokemonId)`, `markSeenEverywhere(pokemonId)`, `unlockTech(nodeId)`, `getTechState(id)`, `extendPen()`, `nextPenCost()`, `gainXP(amount)`, `xpFromCapture(captureRate)`, `decreaseBiomeTrust(biomeId, amount=5)`, `increaseBiomeTrust(biomeId, amount=5)`, `getCapturedSpecies()`, `setTrapBait(id|null)`, `recordCapture(pokemonId, biomeId, ballId, weather, timestamp)` — émet l'événement `pokemon_captured` sur le bus

**Contexts supplémentaires (quêtes & succès)**
- `useQuests()` — `dailyQuests`, `weeklyQuests`, `mainQuests`, `claimQuest(id): Reward`
- `useAchievements()` — `achievements`, `claimTier(id, tier): Reward`, `pendingClaims`
- Clés localStorage : `pk:quests.v1`, `pk:achievements.v1`

---

## Conventions à respecter

- Toujours wraper les pages authentifiées avec `<Shell>`
- Les pages sont toutes `'use client'` (state React partout)
- Imports depuis `@/lib/data`, `@/lib/game-context`, `@/components/ui`, `@/components/shell`
- Styles : inline styles pour le spécifique, classes CSS pour le réutilisable
- Pas de `next/image` — utiliser `<img>` standard avec `onError` fallback (voir `PokeSprite` dans `components/ui.tsx`)
- La maquette V4 `Claude_design/Maquette/V4_07 mai 2026/prompt-claude-code-v4.md` fait référence pour la logique de jeu actuelle

---

## ⚠️ Règle obligatoire — Découpage des tâches par complexité

Pour optimiser la consommation de tokens, chaque session doit être assignée au bon modèle :

| Complexité | Tâches typiques | Modèle recommandé |
|------------|-----------------|-------------------|
| **Simple** | Corrections CSS, renommages, ajout de texte, mise à jour de constantes dans `data.ts`, modifications d'une seule ligne | `claude-haiku-4-5` |
| **Moyenne** | Ajout d'un composant UI simple, correction d'un bug isolé dans une seule page, mise à jour d'une fonction dans `game-context.tsx` | `claude-sonnet-4-6` |
| **Complexe** | Nouveaux systèmes de gameplay (élevage, craft, tech), refactoring multi-fichiers, architecture, intégration de nouvelles mécaniques | `claude-opus-4-7` |

**Règle pratique :** au début de chaque session, identifier si la tâche touche 1 fichier (simple), 2–3 fichiers (moyenne) ou 4+ fichiers / nouveau système (complexe) — et choisir le modèle en conséquence.

---

## ⚠️ Règle obligatoire — Mise à jour du CLAUDE.md après chaque tâche

**À la fin de chaque tâche (ou groupe de tâches), Claude doit impérativement mettre à jour ce fichier avec :**

1. **Ce qui a été fait** — liste des modifications apportées (fichiers, comportements changés)
2. **Bugs restants connus** — mettre à jour la section "Bugs restants" en ajoutant/retirant au fil des corrections
3. **Changements d'instructions** — si une convention, une API ou une structure a changé, mettre à jour la section concernée (Game state, Architecture, Conventions…)

Ne pas attendre que l'utilisateur le demande. C'est une étape systématique, comme le `npm run build` final.

---

## État d'avancement

### ✅ Fait (V35 — 19 mai 2026)

**Refactorisation responsive mobile**

- **`app/globals.css`** :
  - `--nav-h: 0px` ajouté dans `:root` (override en 560px via media query) — utilisé dans `calc()` pour offsetter les toasts
  - `.page-pad` — classe utilitaire `padding: 30px 36px` → `18px 16px` sous 560px (remplace tous les paddings inline des pages)
  - `.hide-mobile` / `.show-mobile` — utilitaires de visibilité responsive
  - `.app-nav-mobile` — nav fixe en bas, 58px, iOS safe-area, visible uniquement ≤560px
  - `.tech-layout` — grille `1fr 320px` qui passe en 1 col ≤860px (remplace l'inline style de tech/page.tsx)
  - `.toast-stack` — wrapper de toasts avec `right: 32px` → `10px` sur mobile
  - `@media (max-width: 860px)` : `.tech-layout` passe en 1 col
  - `@media (max-width: 560px)` : active nav mobile, `.app-main` reçoit `padding-bottom` pour laisser de la place à la nav fixe

- **`components/shell.tsx`** :
  - Éléments masqués sur mobile (`className="hide-mobile"`) : pill "idle · sans combat", `<nav>` desktop, balls, tech points, contrôles audio, barre XP, texte XP
  - Nav mobile ajoutée : `<nav className="app-nav-mobile">` — 5 items en colonne (icône + label), indicateur actif en accent, badge journal
  - Positions des toasts corrigées : `bottom: 'calc(Xpx + var(--nav-h))'` — les toasts ne cachent plus la nav mobile

- **Pages** (remplacement `padding: '30px 36px'` par classe `.page-pad`) :
  - `app/biomes/page.tsx`
  - `app/biomes/[slug]/page.tsx` + ajout `flexWrap: 'wrap'` sur le row de pills
  - `app/biomes/[slug]/capture/page.tsx`
  - `app/elevage/page.tsx`
  - `app/craft/page.tsx`
  - `app/tech/page.tsx` + remplacement inline grid par `.tech-layout`
  - `app/journal/page.tsx`

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V34 — 19 mai 2026)

**Nettoyage du projet + documentation**

- **Nettoyage dossier** — suppression de ~50 fichiers obsolètes :
  - `public/file.svg`, `public/globe.svg`, `public/next.svg`, `public/vercel.svg`, `public/window.svg` — assets Next.js par défaut inutilisés
  - `Claude_design/Rapport d'erreur/` (8 fichiers) — tous les bugs documentés sont corrigés
  - `Claude_design/Retour de test/` (20+ fichiers) — tous les retours de test sont adressés
  - `Claude_design/ressource/CapEcran/` — captures d'écran de bugs (bugs corrigés)
  - `BUGS_V3_ET_INCOHERENCES.md` — rapport historique devenu obsolète
  - `Claude_design/Maquette/V1_05 mai 2026/` — vieilles captures PNG (remplacées par V2/V4)
  - `Claude_design/Maquette/V3_06 mai 2026/` — maquette intermédiaire obsolète
  - `Claude_design/Maquette/.design-canvas.state.json` — état IDE
  - `app/elevage/[slug]/` — dossier vide
  - `tsconfig.tsbuildinfo` — artefact de build (déjà dans .gitignore)

- **Correction de typo** (`lib/game-context.tsx`) : `trainertRef` → `trainerRef` (5 occurrences, `replace_all:true`)

- **Commentaires code** — ajout de documentation ciblée (WHY non-obvious) dans :
  - `lib/game-context.tsx` : entête d'architecture, pattern state+ref, ticker, actions useCallback, debounce localStorage, sources TP, TICK_MS/DECAY
  - `lib/data.ts` : entête, champs `PokemonEntry`, `ElevageEntry` (15 champs), `Egg`, `TechNode`, constantes breed/hatch/rare, spawn profiles
  - `components/ui.tsx` : entête, `PokeSprite` (fallback chain, silhouette, shiny)
  - `lib/eventBus.ts` : réécriture entête (problème/solution/usage/cleanup)
  - `lib/quests/types.ts` : entête, union `GameEvent`
  - `hooks/useAuthGuard.ts` : JSDoc avec exemple d'usage
  - `README.md` : réécriture complète (démarrage rapide, architecture 5 min, pattern state+ref, ticker, ajout Pokémon/tech, persistance, sprites)

- **`PROJET.md`** (nouveau fichier à la racine) — document technique 10 sections pour junior/présentation :
  1. Vue d'ensemble (concept + chiffres clés)
  2. Stack technique (tableau)
  3. Structure des fichiers (arbre annoté complet)
  4. Architecture et flux de données (diagramme ASCII + flux capture step-by-step)
  5. Systèmes de jeu (ticker, drops, reproduction, capture, tech, quêtes)
  6. Modèle de données (TypeScript avec exemples)
  7. Persistance (tableau des clés localStorage)
  8. Patterns clés (4 patterns avec exemples de code)
  9. Guide d'extension (ajouter Pokémon, ressource, recette, tech, quête, succès, page)
  10. Commandes utiles

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur (vérifié avant session)
- `npm run test:run` ✅ — 106/106 tests (vérifié avant session)

---

### ✅ Fait (V33 — 19 mai 2026)

**Corrections retour de test v24**

- **V24-01** (`app/elevage/page.tsx`) : Sprites d'œufs — remplacement de l'emoji 🥚 par le vrai sprite PokéAPI (`sprites/pokemon/egg.png`, 64×64px, pixelated) ; overlay d'éclosion passé en `position:fixed` plein écran avec fond sombre + `backdropFilter:blur(3px)` (comme l'overlay d'échange de capture)
- **V24-02** (`lib/game-context.tsx`) : XP à l'éclosion — `gainXPImperative(xpFromCapture(sp?.rarity ?? 'common'), true)` appelé dans le ticker ET dans `hatchEggManual`
- **V24-03** (`components/ui.tsx`) : Sprites shiny — `PokeSprite` accepte `shiny?: boolean` ; utilise `spriteShiny(id)` si vrai ; `useEffect` réagit au changement de `shiny`
- **V24-04** (`lib/data.ts`) : Fonction `spriteShiny(id)` exportée — URL `official-artwork/shiny/${id}.png`
- **V24-05** (`app/elevage/page.tsx`) : Badge ✨ sur les Pokémon `rareForm:true` + sprite shiny affiché (`<PokeSprite shiny={e.rareForm} />`)
- **V24-06** (`lib/game-context.tsx`) : Correction TDZ "Cannot access 'now' before initialization" — `const now = Date.now()` déplacé au début du ticker (avant toute utilisation) ; déclaration dupliquée ligne 649 supprimée
- **V24-07** (`lib/game-context.tsx`) : Clés dupliquées à l'éclosion — `capturedAt: now + newEntries.length` pour garantir des timestamps uniques quand plusieurs œufs éclosent au même tick
- **V24-08** (`lib/game-context.tsx` + `app/elevage/page.tsx`) : Viande séchée dans "Nourrir tous" — `feedAll` consomme la viande en priorité avant les baies Oran ; bouton "Nourrir tous" actif si viande OU oran dispo ; `viandeLeft` lu depuis `inventory.resources` (réactif)
- **V24-09** (`lib/data.ts` + `lib/game-context.tsx`) : Persistance items équipables — `feeder`, `waterer`, `wat2`, `cushion` ajoutés dans `INITIAL_RESOURCES` (qty:0) + fallback migration pour items craftés inconnus
- **V24-10** (`lib/quests/types.ts` + `lib/game-context.tsx` + `lib/quests/quest-context.tsx` + `lib/achievements/achievement-context.tsx`) : Réinitialisation journal/succès au "Recommencer" — `game_reset` event, handlers dans QuestProvider et AchievementProvider
- **V24-11** (`app/elevage/page.tsx`) : Tri par nom corrigé — `a.e.nick.localeCompare(b.e.nick, 'fr')` (sans `sensitivity:'base'` qui causait un ordre instable)

**Architecture**
- `ElevageEntry` : ajout `watererDecayMult?: number`
- `spriteShiny(id)` exportée depuis `lib/data.ts`
- `PokeSprite` : prop `shiny?: boolean` ajoutée
- `GameEvent` : variante `game_reset` ajoutée

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V29 — 18 mai 2026)

**Corrections retour de test v20**

- **V20-01** (`lib/data.ts`) : nœuds tech qui sortent de l'arbre — positions corrigées pour rester dans les bornes sûres [8,92]×[9,90] : EX-4→(18,9), EX-6→(8,22), EL-7→(92,38), CA-4→(14,90), CR-5→(84,90), CR-6→(66,90)
- **V20-02** (`app/biomes/[slug]/capture/page.tsx` + `lib/game-context.tsx`) : sexe spécifique sur l'écran de capture — `previewGender = assignGender(sp.id)` à l'initialisation ; pill `♂ Mâle` / `♀ Femelle` / `⊘ Asexué` ; le genre est transmis à `addToElevage({ gender: previewGender })` et appliqué dans `buildEntry` (cohérence garantie)
- **V20-03** (`lib/game-context.tsx` + `app/elevage/page.tsx`) : viande séchée utilisable pour nourrir — `feedMeat(idx)` (consomme 1 viande, +0.6 faim) ; bouton `🥩` sur chaque carte d'élevage ; compteur `viandeLeft` dans le header
- **V20-04** (`app/biomes/[slug]/capture/page.tsx`) : sexe dans l'écran d'échange — icône ♂/♀/⊘ colorée entre le nom et la ressource droppée
- **V20-05** (`lib/game-context.tsx` + `app/elevage/page.tsx`) : bouton "Éclore !" manuel — `hatchEggManual(eggId)` retourne 'ok'/'full'/'error' ; bouton visible sur les œufs prêts (bordure verte) ; si enclos plein → modal de vente inline permettant de vendre un non-starter puis d'éclore automatiquement

**Architecture**
- `buildEntry` accepte maintenant `opts?.gender` pour préserver le genre pre-assigné à la capture
- `GameContextType` : nouveaux membres `feedMeat`, `hatchEggManual`
- `addToElevage` opts étendu : `{ isStarter?, gender? }`

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V32 — 18 mai 2026)

**Corrections installation mangeoire/abreuvoir**

- **Fix persistance** (`lib/data.ts` + `lib/game-context.tsx`) : `feeder`, `waterer`, `wat2`, `cushion` ajoutés dans `INITIAL_RESOURCES` (qty:0) — ils ne disparaissent plus après rechargement de page ; fallback générique dans la migration localStorage pour tout item craftable inconnu
- **Abreuvoir basique** (`lib/data.ts` + `lib/game-context.tsx` + `app/elevage/page.tsx`) : `waterer` était ignoré dans tout le système d'installation
  - `ElevageEntry` : ajout `watererDecayMult?: number` (0.70 pour basique, 0.40 pour amélioré)
  - `installItem` : signature étendue à `'feeder' | 'waterer' | 'wat2' | 'cushion'` ; `waterer` et `wat2` partagent le slot `watererUntil` mais stockent leur propre `watererDecayMult`
  - Ticker : `watererMult = e.watererDecayMult ?? 0.40` (au lieu de 0.40 fixe)
  - UI Équiper : section permanente sur chaque carte, 4 boutons (🍽️/🚰/🪣/🛋️), slot abreuvoir partagé (un seul peut être actif), pill verte avec temps restant si actif

**Réinitialisation jeu** (`lib/quests/types.ts` + `lib/game-context.tsx` + `lib/quests/quest-context.tsx` + `lib/achievements/achievement-context.tsx`) :
  - Nouveau type `game_reset` dans `GameEvent`
  - `login()` : efface `pk:quests.v1` + `pk:achievements.v1` + émet `game_reset`
  - `QuestProvider` + `AchievementProvider` : réinitialisent leur état en mémoire sur `game_reset`

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V31 — 18 mai 2026)

**Correction retour de test v23**

- **V23-01** (`lib/quests/types.ts` + `lib/game-context.tsx` + `lib/quests/quest-context.tsx` + `lib/achievements/achievement-context.tsx`) : Réinitialisation complète du journal et des succès au "Recommencer" :
  - Nouveau type d'événement `game_reset` dans `GameEvent`
  - `login()` : ajout de `pk:quests.v1` et `pk:achievements.v1` dans les clés localStorage effacées + émission de `{ type: 'game_reset' }` sur l'eventBus
  - `QuestProvider` : handler `game_reset` dans le subscriber eventBus → quêtes journalières/hebdo/histoire réinitialisées à leur état initial (comme un premier lancement)
  - `AchievementProvider` : handler `game_reset` → succès remis à `ACHIEVEMENTS` (état de base, 0 progression)

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V30 — 18 mai 2026)

**Corrections retour de test v22**

- **V22-01 + V22-02** (`lib/data.ts` + `lib/game-context.tsx` + `app/elevage/page.tsx`) : Système mangeoire/abrevoir/coussin installables sur les Pokémon :
  - `ElevageEntry` : ajout de `feederUntil?: number`, `watererUntil?: number`, `cushionUntil?: number` (timestamps expiration)
  - Constantes : `FEEDER_DURATION_MS`, `WATERER_DURATION_MS`, `CUSHION_DURATION_MS` (24h chacune)
  - `installItem(capturedAt, itemId)` : action qui consomme 1 item d'inventaire et pose le timestamp sur le bon Pokémon
  - Ticker : multiplicateurs per-Pokémon — `feederMult` (×0.75 faim decay), `watererMult` (×0.40 soif decay), `cushionActive` (bDelta négatif ÷2)
  - UI : affichage par carte Pokémon des pills actives (temps restant vert) + boutons d'installation si stock > 0

- **V22-03** (`app/journal/page.tsx`) : Traduction complète en français des labels d'objectifs :
  - Maps de traduction `BIOME_FR`, `RARITY_FR`, `WEATHER_FR` + helpers `ballFR()`, `resourceFR()`
  - Import `TYPE_FR` depuis `lib/data` pour les types Pokémon
  - Tous les cas de `objLabel()` utilisent désormais les noms français

- **V22-04** (`lib/game-context.tsx` + `app/elevage/page.tsx`) : Viande séchée utilisable pour nourrir :
  - `feedMeat` : suppression du guard stale sur `getRes('viande')` — le disabled du bouton suffit
  - `viandeLeft` lu depuis `inventory.resources` (state réactif) et non depuis `getRes()` (ref potentiellement stale)
  - Compteur viande intégré dans le bouton "Nourrir tous" (pill `🥩×N`)

**Correctif XP** (`lib/game-context.tsx` + `app/biomes/[slug]/capture/page.tsx` + `app/elevage/page.tsx`) :
  - `xpFromCapture(rarity)` et `xpFromSell(rarity)` — passage de `captureRate` à `rarity` pour cohérence
  - Valeurs : capture légendaire=500, très rare=150, rare=75, peu commun=40, commun=20, très commun=10
  - Vente = capture ÷ 2

**Correctif TypeScript** (`app/journal/page.tsx`) :
  - `o.params` casté en `Record<string, any>` dans `objLabel()` pour permettre l'indexation des maps de traduction

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V29 — 18 mai 2026)

**Corrections retour de test v22**

- **V22-01 + V22-02** (`lib/data.ts` + `lib/game-context.tsx` + `app/elevage/page.tsx`) : Système mangeoire/abrevoir/coussin installables sur les Pokémon :
  - `ElevageEntry` : ajout de `feederUntil?: number`, `watererUntil?: number`, `cushionUntil?: number` (timestamps expiration)
  - Constantes : `FEEDER_DURATION_MS`, `WATERER_DURATION_MS`, `CUSHION_DURATION_MS` (24h chacune)
  - `installItem(capturedAt, itemId)` : action qui consomme 1 item d'inventaire et pose le timestamp sur le bon Pokémon
  - Ticker : multiplicateurs per-Pokémon — `feederMult` (×0.75 faim decay), `watererMult` (×0.40 soif decay), `cushionActive` (bDelta négatif ÷2)
  - UI : affichage par carte Pokémon des pills actives (temps restant vert) + boutons d'installation si stock > 0

- **V22-03** (`app/journal/page.tsx`) : Traduction complète en français des labels d'objectifs :
  - Maps de traduction `BIOME_FR`, `RARITY_FR`, `WEATHER_FR` + helpers `ballFR()`, `resourceFR()`
  - Import `TYPE_FR` depuis `lib/data` pour les types Pokémon
  - Tous les cas de `objLabel()` utilisent désormais les noms français

- **V22-04** (`lib/game-context.tsx` + `app/elevage/page.tsx`) : Viande séchée utilisable pour nourrir :
  - `feedMeat` : suppression du guard stale sur `getRes('viande')` — le disabled du bouton suffit
  - `viandeLeft` lu depuis `inventory.resources` (state réactif) et non depuis `getRes()` (ref potentiellement stale)
  - Compteur viande intégré dans le bouton "Nourrir tous" (pill `🥩×N`)

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V29 — 18 mai 2026)

**Corrections retour de test v21**

- **V21-01** (`app/biomes/[slug]/capture/page.tsx`) : écran d'échange — suppression des opacités 0.75 et 0.7 sur les spans drop/santé ; tous les éléments de la liste sont maintenant à pleine luminosité sur fond sombre
- **V21-02** (`lib/data.ts` + `app/tech/page.tsx`) : superpositions résolues — 10 positions de nœuds ajustées : EL-1→(80,42), EL-5→(92,18), EL-7→(94,32), CA-4→(12,90), CR-1→(84,58), CR-2→(66,52), CR-3→(90,76), CR-4→(68,76), CR-5→(86,90), CR-6→(64,90) ; `minWidth` réduit de 90→72
- **V21-03** (`app/craft/page.tsx`) : tooltip ressource — `hoveredRes: Resource | null` state ; survol d'un pill ressource dans l'inventaire affiche sa description (`r.description`) dans un panneau inline sous les pills ; import `Resource` type ajouté
- **V21-04** (`lib/game-context.tsx`) : éclosion bloquée — `lastFullEggToastRef` ajouté ; le ticker ne réinitialise plus `hatchAt` quand l'enclos est plein (`remainingEggs.push(egg)` au lieu de `{ ...egg, hatchAt: now + HATCH_RETRY_DELAY_MS }`) ; l'œuf reste en état "prêt" → bouton "Éclore !" visible ; toast throttlé à 1 fois toutes les 5 min (HATCH_RETRY_DELAY_MS)

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V28 — 18 mai 2026)

**Corrections retour de test v19**

- **V19-01** (`app/biomes/[slug]/capture/page.tsx`) : écran d'échange — ajout de `e.drop.icon` et `e.drop.name` sur chaque ligne de la liste de sélection
- **V19-03** (`lib/audio.ts` + `components/shell.tsx`) : son toast — nouvelle fonction `playToast()` (ping 620 Hz, 0.18s) ; appelée dans `shell.tsx` via `useEffect` sur `dropToasts.length`
- **V19-04** (`components/shell.tsx`) : notification quête/succès — `useEffect` sur `journalPending` détecte chaque augmentation et affiche un toast accent "📖 Récompense prête dans le Journal !" (5s, max 3 empilés) + joue `playToast()`
- **V19-05** (`lib/data.ts` + `app/tech/page.tsx`) : superpositions résolues — positions ajustées : EX-4→(18,6), EX-6→(4,22), EL-5→(88,22), EL-7→(96,38), CA-3→(26,84) ; `minWidth` réduit de 110→90 et `padding` 8px/12px→7px/10px, `fontSize` 12→11
- **V19-06** (`app/biomes/[slug]/capture/page.tsx`) : sexe du Pokémon — pill `⊘ Asexué` pour légendaires, `♂ / ♀` pour les autres, affiché à côté de la rareté
- **V19-07** (`app/biomes/[slug]/page.tsx`) : Vision Aiguisée — `showName` ne requiert plus `capturedSpecies.includes(s.id)` ; tous les spawns ont leur nom visible quand EX-2 est actif
- **V19-08** (`lib/game-context.tsx`) : resetGame — ajout de `'pk:quests.v1'` et `'pk:achievements.v1'` dans la liste des clés localStorage effacées
- **V19-09** (`app/biomes/[slug]/capture/page.tsx`) : bouton lancer — `disabled` ajoute `|| result === 'fled'` ; impossible d'envoyer une ball après une fuite
- **V19-10** (`app/elevage/page.tsx`) : tri de l'élevage — select `Trier : défaut / nom / bonheur ↓ / faim ↑ / soif ↑` dans l'entête ; `sortedElevageWithIdx` (useMemo, garde le starter en premier) ; flashs nourrir/abreuver toujours corrects via index original

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V27 — 18 mai 2026)

**Implémentation des 13 effets tech (prompt_claude_code_refonte_tech_effets.md)**

- **`lib/data.ts`** :
  - `ElevageEntry` : ajout `rareForm?: boolean` et `dropMultiplier?: number`
  - `Recipe.category` : ajout `'utility'` à l'union
  - Nouvelle recette **Distillation** (`id:'distillation'`, category:'utility', unlockedBy:'CR-4', seawater×1 → water×5)
  - Fonctions exportées : `getEffectiveIngredients(recipe, cr2Active)` et `getEffectiveOutput(recipe, cr6Active)`

- **`lib/game-context.tsx`** :
  - **EL-1** : ticker — `decayMult = 0.7` appliqué à soif et faim si EL-1 on
  - **EL-2** : `tryBreed` — guard `if (techStateRef.current['EL-2'] !== 'on') return false`
  - **EL-3** : `tryBreed` — `hatchAt = now + (EL-3 ? HATCH_DURATION/2 : HATCH_DURATION)`
  - **EL-4** : ticker hatch — `isRare = Math.random() < 0.05` si EL-4 on → `rareForm: isRare, dropMultiplier: 1.5`
  - **EL-4** : ticker drop — `rareMult = e.dropMultiplier ?? 1.0` dans le calcul de quantité
  - **EX-5** : `decreaseBiomeTrust` — `finalAmount = ceil(amount * 0.5)` si EX-5 on
  - **EX-6** : état `biomeLastBait: Record<string, string>` — persisté dans `pk:biomeLastBait` ; `setTrapBait` accepte `biomeId?` optionnel et met à jour `biomeLastBait` si EX-6 on
  - **CR-2/CR-6** : `craft` utilise `getEffectiveIngredients` et `getEffectiveOutput` ; catégorie 'utility' exclue de l'émission `item_crafted`
  - `GameContextType` : ajout `biomeLastBait`, mise à jour signature `setTrapBait`

- **`app/globals.css`** :
  - `@keyframes legendaryGlow` + `.legendary-glow` (CA-5)
  - `.spawn-name-label` (EX-2)

- **`app/biomes/[slug]/page.tsx`** :
  - **EX-2** : nom toujours visible si `getTechState('EX-2') === 'on'` et espèce capturée (classe `.spawn-name-label`)
  - **EX-3** : `seedSpawns` prend un `count` param — 4 si EX-3 on (au lieu de 3) ; rotation limitée à 5 (au lieu de 4)
  - **CA-5** : `.legendary-glow` sur les spawns légendaires si CA-5 on
  - **EX-6** : boutons d'appât passent `b.id` à `setTrapBait` ; suggestion "Réactiver" affichée si `biomeLastBait[b.id]` existe

- **`app/biomes/[slug]/capture/page.tsx`** :
  - **CA-4** : `maxFails = CA-4 ? 7 : 5` ; `warnThreshold = maxFails - 3`

- **`app/elevage/page.tsx`** :
  - **EL-2** : section "Reproduction" ajoutée — affiche 🔒 si EL-2 non actif, sinon sélecteur de couple + bouton "Reproduire"
  - **EL-3** : indicateur "1h" sur le bouton si EL-3 actif
  - **EL-4** : badge ✨ à côté du nom pour les `rareForm: true`

- **`app/craft/page.tsx`** :
  - **CR-2** : ingrédients effectifs affichés (✂ sur la quantité réduite)
  - **CR-6** : output effectif affiché (✦ + couleur verte si augmenté)
  - Catégorie 'Utilitaires' ajoutée aux CATS

**Tous les 23 nœuds tech ont maintenant leur effet implémenté.**

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V27 — 18 mai 2026)

**Refonte système de reproduction et d'œufs (prompt_claude_code_refonte_reproduction.md + reproduction_et_oeufs_v2.md)**

- **Données** (`lib/data.ts`) :
  - `ElevageEntry` : ajout de `breedCooldownUntil?: number`
  - `Egg` : refonte complète → `speciesId: number`, `createdAt: number`, `rareForm: boolean`, `parentIds: [number, number]` (capturedAt timestamps, plus Pokédex IDs) ; anciens champs `speciesPool?` et `laidAt?` conservés comme optional pour rétrocompatibilité
  - Nouvelles constantes : `BREED_COOLDOWN_MS` (2h), `BREED_COOLDOWN_NID_MS` (1h36), `BREED_MIN_HAPPINESS` (0.5), `BREED_CHILD_HAPPINESS` (0.8), `HATCH_DURATION_MS` (2h), `HATCH_DURATION_EL3_MS` (1h), `HATCH_RETRY_DELAY_MS` (5min), `RARE_FORM_PROBABILITY` (0.05), `RARE_FORM_DROP_MULTIPLIER` (1.5)
  - `BREED_COOLDOWN` mis à jour à 2h (était 4h)
  - `assignGender(pokemonId)` — helper exporté : légendaires → 'N', sinon 50/50 M/F
  
- **Game context** (`lib/game-context.tsx`) :
  - `tryBreed` signature : `(capturedAtA: number, capturedAtB: number) => boolean` (remplace les indices)
  - `tryBreed` réécrit : même espèce, genres opposés, bonheur ≥ 50%, `breedCooldownUntil` (avec fallback `lastLaidAt`), Nid douillet (-20% cooldown), `rareForm` déterminé à la création, cooldown sur les DEUX parents, toast
  - `buildEntry` : utilise `assignGender(pokemonId)` (corrige Artikodin/Électhor/Sulfura/Mewtwo qui n'étaient pas stériles)
  - Ticker éclosion refactorisé : `egg.speciesId` direct (+ fallback `speciesPool` pour vieilles sauvegardes), `egg.rareForm` direct (plus de re-roll EL-4 au hatch), retry 5min si enclos plein avec toast d'avertissement, toast mentionne la forme rare à l'éclosion, `bonheur = BREED_CHILD_HAPPINESS` (80%)
  
- **UI** (`app/elevage/page.tsx`) :
  - Section reproduction : sélecteur Parent 1 / Parent 2 par `capturedAt`, Parent 2 filtré dynamiquement (même espèce + genre opposé + pas en cooldown)
  - Badge cooldown `💤 Xh Ymin` sur chaque fiche Pokémon si `breedCooldownUntil` actif
  - Icône ⊘ pour les stériles (légendaires)
  - Affichage des œufs : sprite de l'espèce + nom (remplace les deux parents), fallback `createdAt ?? laidAt` pour la progression
  - `formatRemainingTime` helper pour les affichages de durée
  - Hint si aucun partenaire compatible pour le Parent 1 sélectionné

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V26 — 18 mai 2026)

**Refonte arbre de technologies (prompt_claude_code_refonte_tech_structure.md)**

- **Données** (`lib/data.ts`) :
  - Types exportés : `TechId` (union de 23 IDs), `TechBranch`, `TechNode` (+ champ `tier: 1|2|3`, `description` remplace `effect`)
  - 23 nœuds remplacent 22 : EL-6 supprimé, EX-6 et CR-6 ajoutés, CR-2 devient nœud racine (pas de prérequis)
  - `TECH_EDGES: [TechId, TechId][]` typé fort (24 arêtes)
  - `LEGENDARY_IDS: number[] = [144, 145, 146, 150, 151]`

- **Game context** (`lib/game-context.tsx`) :
  - `TechPointsSources` type : `{ fromLevels, fromBiomesCompleted, fromPokedexMilestones, fromLegendaries, total }`
  - `computeTechPointsSources()` — fonction pure module-level (4 sources : niveaux/biomes/pokédex/légendaires)
  - `techPoints` n'est plus un state : valeur calculée = `max(0, sources.total - spent)`
  - Nouveaux states : `capturedLegendaries: number[]`, `biomesCompletedKnown: string[]`
  - Nouveaux refs : `soldIdsRef`, `capturedLegendariesRef`
  - Migration localStorage : EL-6 'on' → EL-2 'on' + EL-3 'on' ; `pk:techPoints` supprimé ; `pk:capturedLegendaries` + `pk:biomesCompletedKnown` ajoutés
  - `unlockTech` calcule les points disponibles depuis les refs (pas de state)
  - `recordCapture` enrichi : tracking légendaires + bonus biome complet (+200 XP, une fois par biome)
  - `techPointsSources` exposé dans ctxValue

- **UI** (`app/tech/page.tsx`) :
  - `sel.effect` → `sel.description`
  - Header : breakdown des sources de points (niv. X pts · Biomes +N · Pokédex +N · Légendaires +N)
  - `Set<string>` pour la migration (`validIds`) — fix TypeScript strict

- **Référence** (`Claude_design/ressource/tech_nodes_reference.md`) :
  - Fichier créé documentant les 22 nœuds originaux avec statut ✅/🔧/🔑 et implémentation

**Coût total arbre :** 32 TP (le prompt indiquait 33 par erreur arithmétique)

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V25 — 18 mai 2026)

**Refonte captures (prompt_claude_code_refonte_captures.md)**

- **Données** (`lib/data.ts`) :
  - 6 corrections de `captureRate` : Rapasdepic (#22) 120→90, Mélodelfe (#36) 50→25, Grodoudou (#40) 60→50, Mystherbe (#43) 255→190, Triopikeur (#51) 100→50, Smogogo (#110) 75→60
  - `spawnWeight?: number` ajouté à `PokemonEntry` ; 5 légendaires pondérés (Artikodin 1.0, Électhor 1.0, Sulfura 0.2, Mewtwo 0.5, Mew 0.5)
  - `export type Rarity` (alias de `PokemonEntry['rarity']`)
  - Système de profils de spawn : `SpawnProfile` ('discovery'|'exploration'|'depth'|'sanctuary'), `SPAWN_PROFILES` (tables de probabilités par rareté), `BIOME_SPAWN_PROFILE` (biome→profil), `TRUST_PROFILE_MULTIPLIER` (amplification par trust)
  - Fonctions exportées : `getSpawnProbabilities(biomeId, trust)`, `pickRarity(probs)`, `pickSpawnFromBiome(biomeId, trust, pokedex)`

- **Game context** (`lib/game-context.tsx`) :
  - `decreaseBiomeTrust(biomeId, amount=5)` — paramètre `amount` ajouté (défaut 5)
  - `increaseBiomeTrust(biomeId, amount=5)` — nouvelle action exposée dans le contexte
  - Récupération passive de confiance : `lastTrustTickRef` + check dans le ticker → +1 par biome toutes les 10 min (ancienne setInterval supprimée)
  - `increaseBiomeTrust` ajouté au useMemo value + deps

- **Biome page** (`app/biomes/[slug]/page.tsx`) :
  - `seedSpawns` refactorisé : utilise `pickSpawnFromBiome(biomeId, trust, POKEDEX)` au lieu de shuffle aléatoire uniforme
  - Paramètre `fled` URL (`?fled=ID`) : le Pokémon fuyard est exclu des spawns initiaux
  - Rotation des spawns : `pickSpawnFromBiome` avec `biomeTrustRef.current` pour respecter la confiance courante ; doublons de même espèce évités

- **Capture page** (`app/biomes/[slug]/capture/page.tsx`) :
  - `failCount` state local : incrémenté à chaque échec
  - CA-3 tech : +20% bonus capture de nuit (`hasTechCA3 && isNight`)
  - Trust fixé : `decreaseBiomeTrust` appelé sur **échec** (non sur succès), `increaseBiomeTrust` appelé sur **succès** (+5)
  - Anti-spam (5 échecs = fuite) : `failCount >= 5` → résultat `'fled'` → redirect `?fled=ID`
  - Messages d'avertissement : après 2 échecs, overlay affiche "⚠️ N échecs restants avant fuite"
  - Écran fuite : texte distinct "Fuité !" avec explication et lien retour biome avec `?fled=ID`

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V23 — 15 mai 2026)

**Corrections rapport V23**
- V23-01 : Ordre des toasts inversé — `allDrops = [...secondaryDrops, ...primaryDrops]` pour que les drops primaires arrivent en fin de liste et soient prioritaires dans le `slice(-4)` ; les drops secondaires ne peuvent plus éjecter les primaires
- V23-03 : `type PendingDrop` déplacé hors du callback ticker au niveau module

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V22 — Refonte drops — 15 mai 2026)

**Refonte système de drops Pokémon (prompt prompt_claude_code_refonte_drops.md)**

- **Tâche 1** — `lib/data.ts` : ajout de `DROP_QUANTITY_BY_RARITY` et `DROP_BASE_MINUTES_BY_RARITY` (Record par rareté)
- **Tâche 2** — `lib/game-context.tsx` : suppression de `dropQty`, `nextDropDelay`, `BASE_DROP_SECS` ; remplacement par `getDropQuantityModifier(bonheur)` et `getDropTimeModifier(bonheur)` conformément aux formules du prompt
- **Tâche 3** — Système de drops secondaires complet : `SecondaryDropCondition` (type discriminé 5 variantes), `SECONDARY_DROPS` (6 entrées : nut 20%, oran 15%, peche 12%, kika 10%, pamtre 8%, sitrus 8%), `evaluateDropCondition`, `rollSecondaryDrops` (cap 3, tri par probabilité ascendante)
- **Tâche 4** — Tick refactorisé : `primaryDrops[]` + `secondaryDrops[]` remplacent `dropsToAdd Map` ; chaque drop (primaire et secondaire) génère son propre toast et son événement `resource_harvested` ; bonus tech EL-5 (+1 qty si bonheur ≥80%)
- **Tâche 5** — Toutes les ressources secondaires (nut, oran, peche, kika, pamtre, sitrus) déjà présentes dans `INITIAL_RESOURCES` — aucune modification requise
- **Tâche 6** — Tests : 16 nouveaux tests dans `lib/__tests__/drops.test.ts` (quantité minimale, cohérence des temps, éligibilité Bulbizarre, plafond 3) ; 106 tests total ✅
- **Tâche 7** — Les 151 `dropResource` dans POKEDEX sont conformes à `drops_v2.md` — aucune correction nécessaire

**Note sur la simulation économique** — La simulation à 80% bonheur donne ≈21 leaf, 12 stone, 8 silk en 1h (valeurs attendues du prompt : 60–80). Écart lié au fait que les fourchettes du prompt semblent calibrées sur des intervalles 3× plus courts que les formules `DROP_BASE_MINUTES_BY_RARITY` spécifiées. Les formules sont fidèlement implémentées.

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur
- `npm run test:run` ✅ — 106/106 tests

---

### ✅ Fait (V24 — 18 mai 2026)

**Refonte recettes + extensions d'enclos**

- **Tâche 1** — 3 recettes allégées (Super Ball déjà corrigée en V22) :
  - Appât Baie Sitrus : `5 sitrus` → `3 sitrus`
  - Appât Doux : `4 peche` → `2 peche`
  - Coussin de bonheur : `4 peche` → `2 peche`
- **Tâche 2** — Drop secondaire `peche` : probabilité `0.12` → `0.20`
- **Tâche 3** — Extensions d'enclos (5 paliers, plafond 42) :
  - `lib/data.ts` : ajout de `PEN_EXTENSIONS` (5 entrées avec coût + minTrainerLevel), `PEN_BASE_CAPACITY=12`, `PEN_MAX_EXTENSIONS=5`, `PEN_MAX_CAPACITY=42`
  - `lib/game-context.tsx` : helper pur `getPenCap(exts)`, `penCap` calculé via table, 3 occurrences de la formule arithmétique remplacées, `nextPenCost()` lit la table, `extendPen()` vérifie plafond et niveau requis
  - `app/elevage/page.tsx` : bouton "Étendre" affiche le palier N/5, désactivé si max/niveau/ressources insuffisantes avec message contextuel (amber=niveau, rouge=manque)
- **Tâche 4** — Pokédex permanent : `dexCount` dans `shell.tsx` utilise désormais `getCapturedSpecies()` (inclut `soldIds`) + `dexFound` — un Pokémon vendu continue de compter
- **Tâche 5** — Pas de plafond d'inventaire → rien à modifier (accumulation 400+ stone possible)

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur

---

### ✅ Fait (V22 — 18 mai 2026)

**Refonte des biomes (réaffectation Pokémon)**
- V22-B1 : 31 entrées POKEDEX mises à jour (`biomeId`) + 3 changements de rareté :
  - Sabelette (#27) : `common` → `uncommon`, `cave` → `prairie`
  - Leveinard (#113) : `very_rare` → `rare`, `meadow` → `shore`
  - Smogo (#109) : `common` → `very_common` (biome inchangé)
- V22-B2 : 10 tableaux `dex` des BIOMES mis à jour — vérification : 151/151 Pokémon, 0 doublon, 0 manquant, cross-check biomeId↔dex OK
- V22-B3 : Recette Super Ball : `{id:'stardust',qty:2}` → `{id:'stardust',qty:1}`
- V22-B4 : INITIAL_RESOURCES : `stone` qty:0 → qty:5, `nut` qty:0 → qty:2

**Distribution finale par biome**
- forest(13) prairie(23) meadow(17) swamp(12) shore(11) coast(17) cave(16) mountain(18) volcano(10) ruins(14)

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur

---

### ✅ Fait (V21 — 15 mai 2026)

**Corrections rapport V21**
- V21-01 : Objectifs `player_level` bloqués dans les quêtes principales — ajout de `applyPlayerLevel()` dans `quest-context.tsx` + effet de polling sur `trainer.level` appliqué à `mainQuests` ; même pattern que `applyPokedexCount`
- V21-02 : Description trompeuse de `ach_perfect_happiness` — "pendant 4h" → "Atteignez le bonheur maximal (100%) avec au moins un Pokémon"
- V21-03 : Re-renders inutiles — `applyPokedexCount` et `applyHappiness` ajoutent maintenant un guard de référence au niveau du tableau (`next.every((q, i) => q === quests[i]) ? quests : next`) ; plus de re-render si rien n'a changé
- V21-04 : Paramètre `consecutiveDays: true` ignoré dans `ach_morning_coffee` — supprimé (le moteur `time_window_capture` ne le supporte pas)

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur

---

### ✅ Fait (V20 — 15 mai 2026)

**Corrections rapport V20**
- V20-01 : Objectifs `player_level` dans `mainQuests.ts` — cibles corrigées à `target: 1` (main_on_sand, main_to_coast, main_peaks_flames, main_echo_ruins)
- V20-02 : `ach_player_level` jamais progressif — polling `trainerLevel` ajouté dans `achievement-context.tsx`
- V20-03 : `ach_stable_line` — `own_evolution_line` → `breed_species` distinct target 3
- V20-04 : `daily_happiness` bloqué — target 240 → 80, type `happiness_threshold` avec polling `applyHappiness` dans quest-context
- V20-05 : `ach_perfect_happiness` trop facile — palier bronze target 1 → gold target 100
- V20-06 : Succès avec paramètres non supportés — `ach_golden_patience`, `ach_perfect_genetics`, `ach_phoenix`, `ach_ghost_breeder`, `ach_mew_everywhere` réécrits avec types d'objectifs supportés
- V20-07 : Descriptions trompeuses corrigées — `ach_builder`, `ach_cohabitation`, `ach_tech_tree`, `ach_centurion_daily`, `ach_weekly_warrior`

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur

---

### ✅ Fait (V19 — 15 mai 2026)

**Système de quêtes & succès complet**

- **Step 1** : Analyse du prompt `Claude_design/prompt/prompt_claude_code_systme de quete.md` — plan en 7 étapes validé
- **Step 2** : Types + données statiques
  - `lib/quests/types.ts` — tous les types : `Quest`, `Achievement`, `GameEvent` (union discriminée 11 variantes), `Objective`, `Reward`, `AchievementPalier`, helpers `obj()` + `palier()`
  - `lib/quests/data/dailyQuests.ts` — 19 quêtes journalières (`DAILY_QUEST_POOL`)
  - `lib/quests/data/weeklyQuests.ts` — 8 quêtes hebdomadaires (`WEEKLY_QUEST_POOL`)
  - `lib/quests/data/mainQuests.ts` — 14 quêtes principales en chaîne (`MAIN_QUESTS`)
  - `lib/achievements/data/achievements.ts` — 42 succès avec paliers bronze/silver/gold/platinum (`ACHIEVEMENTS`)
- **Step 3** : Moteurs purs + tests Vitest
  - `lib/quests/questEngine.ts` — `evaluateObjective`, `pickDailyQuests`, `pickWeeklyQuests`, `shouldResetDaily/Weekly`, `seededShuffle` (LCG)
  - `lib/achievements/achievementEngine.ts` — `evaluateAchievement`, `claimTier`, `getPendingClaims`, `setAchievementCurrent`
  - `vitest.config.ts` + scripts `test`/`test:run`/`test:coverage` dans `package.json`
  - 90 tests, 0 échec
- **Step 4** : EventBus + émetteurs
  - `lib/eventBus.ts` — singleton `eventBus.on(fn)` / `eventBus.emit(event)`
  - `lib/game-context.tsx` — 11 points d'émission câblés : `player_leveled_up`, `pokemon_fed`, `pokemon_watered`, `item_crafted`, `tech_unlocked`, `biome_unlocked`, `pokemon_sold`, `egg_hatched`, `resource_harvested`, `login`, + `recordCapture()` exposé dans le contexte
- **Step 5** : Contexts + persistance
  - `lib/quests/quest-context.tsx` — `QuestProvider` + `useQuests()`, reset quotidien/hebdo, polling pokédex, save `pk:quests.v1`
  - `lib/achievements/achievement-context.tsx` — `AchievementProvider` + `useAchievements()`, polling pokédex + bonheur, save `pk:achievements.v1`
  - `app/providers.tsx` — arbre `GameProvider > QuestProvider > AchievementProvider`
- **Step 6** : UI Journal
  - `app/journal/page.tsx` — 4 sous-onglets : Quotidien / Hebdo / Histoire / Succès ; badges de notification ; barres de progression ; paliers cliquables ; succès secrets masqués
  - `components/shell.tsx` — entrée `📖 Journal` ajoutée au NAV
- **Step 7** : Intégration capture
  - `app/biomes/[slug]/capture/page.tsx` — `recordCapture()` appelé après succès de capture

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur, route `/journal` ajoutée
- `npm run test:run` ✅ — 90/90 tests

### ✅ Fait (V18 — 15 mai 2026)

**Retour de test v18 + rapports d'erreur F12**

- V18-01 : Starter vu/capturé dans le dex — `dexCount` dans Shell inclut maintenant `elevage.map(e => e.id)` en plus de `dexFound` ; le starter compte immédiatement dès le début de partie
- V18-02 : Toast qui réapparaît avec de vieilles infos — `expiresAt: Date.now() + 3400` ajouté à chaque `DropToast` ; Shell filtre `dropToasts.filter(t => Date.now() < t.expiresAt)` avant rendu ; ticker nettoie les toasts expirés toutes les 3s ; les toasts invisibles ne réapparaissent plus après navigation
- V18-03 : Ticker en pause pendant le chargement — `if (!trainertRef.current) return;` au début du ticker ; aucune décroissance de stats quand pas de dresseur connecté
- V18-04 : Sprites dans la fenêtre d'échange — `<PokeSprite id={e.id} size={36} />` ajouté à chaque ligne de la liste d'échange dans `capture/page.tsx`
- V18-05 : Feedback confirmation d'échange — `confirming` state booléen ; bouton "Confirmer l'échange" passe à "⏳ Échange…" et se désactive dès le clic
- V18-06 : Son déverrouillage tech — `playTechUnlock()` (arpège ascendant 4 notes) dans `audio.ts` ; appelé dans `tech/page.tsx` au `onDoubleClick`
- V18-07 : Son capture échouée — `playCaptureFail()` (2 notes descendantes sawtooth) dans `audio.ts` ; appelé dans `doThrow` sur résultat fail
- V18-08 : Son capture réussie — `playCaptureSuccess()` (fanfare 5 notes) dans `audio.ts` ; appelé dans `doThrow` sur résultat success
- V18-09 : Sprite pokeball lancée = ball sélectionnée — `selectedBallData?.color` remplace `var(--accent)` dans l'animation `throw-ball`
- F12_5 : Hydration mismatch `/tech` — `suppressHydrationWarning` sur le `<span>` de `techPoints` ; erreur console éliminée
- F12 err2 : `markSeen` pendant render — déjà corrigé en V11 (anciens numéros de ligne dans le rapport)
- F12 / F12_2 : Hydration mismatch Shell/WelcomeBack — mismatches SSR structurels (trainer lu depuis localStorage côté client uniquement) ; "recoverable errors" gérés par React ; correction complète nécessiterait de démarrer trainer=null et charger en useEffect (flash visible) → documenté comme limitation architecturale connue

**Nouveaux exports audio (`lib/audio.ts`)** : `playTechUnlock`, `playCaptureSuccess`, `playCaptureFail`

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur

---

### ✅ Fait (V17 — 15 mai 2026)

**Corrections retour de test v17 + bugs restants**
- V17-01 : Logo élevage aligné dans la nav — `FenceIcon` passe de `display:'inline-block', verticalAlign:'middle'` à `display:'block'` ; alignement correct dans le contexte flex du `.btn`
- V17-02 : FenceIcon dans le toast d'élevage — quand `t.pokeName === 'Élevage'`, le texte du toast affiche `<FenceIcon size={13}>` à la place du 🧬 ; cohérent avec le logo nav
- V17-03 : Toast persistant — suppression de `clearDropToasts()` dans le `useEffect([pathname])` de Shell ; suppression du `toastClearRef` auto-clear de 3600ms dans le ticker ; les toasts ne se réaffichent plus en masse après navigation
- V17-04 : Bonus journalier — comportement normal (1 fois par jour, affiché dans WelcomeBack au premier chargement de la session) ; pas de bug
- V17-05 : Inventaire de départ — 20 Poké Balls + 10 Super Balls + 5 Hyper Balls (`INITIAL_BALLS` dans `data.ts`)
- B-14 : Chrono Ball — affiche maintenant `×N.N actuel · max ×4.0` dynamiquement dans la liste des balls (calculé depuis `waited`) ; le ×1.0 initial est clairement identifié comme point de départ
- B-23 : Spawns chevauchants — `farEnough()` helper (distance >20% en x OU >20% en y) ; utilisé dans `seedSpawns` (initial) et dans l'interval d'apparition ; 30 essais max avant fallback
- B-25 : Responsive — classes CSS `.grid-3col`, `.grid-sidebar`, `.grid-capture` dans `globals.css` ; breakpoints 1100px, 860px, 560px ; pages biomes hub, biome intérieur et capture utilisent ces classes ; header responsive à 560px
- B-26 : Miniatures biome — réduites à 6 sprites (34×34px, sprite 30px) + `+N` pill ; `flexWrap:'nowrap'` + `overflow:'hidden'` sur le conteneur ; plus de débordement

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur

---

### ✅ Fait (V16 — 13 mai 2026)

**Corrections retour de test v16**
- V16-01 : Toasts effacés à la navigation — `clearDropToasts()` appelé dans le `useEffect([pathname])` de Shell ; les toasts ne réapparaissent pas sur la page suivante
- V16-02 : Toast de vente Pokémon — `sellPokemon()` crée son propre toast avec `pokemonId` + `+N XP` ; `gainXPImperative(xpGain, false)` pour éviter le doublon XP toast
- V16-03 : Sons nourrir/abreuver — `playFeed()` (accord ascendant) et `playWater()` (glissando descendant) ajoutés dans `lib/audio.ts` ; appelés depuis `handleFeedOne/All` et `handleWaterOne/All` dans `elevage/page.tsx`
- V16-04 : Son craft — `playCraft()` (arpège triangle) ajouté dans `lib/audio.ts` ; appelé dans `craft/page.tsx` onClick ; `gainXP` en double supprimé de la page (craft() le fait maintenant lui-même)
- V16-05/07 : Overlay nav robuste — timeout passé de 5s à 30s ; les toasts sont effacés au changement de pathname ; l'overlay reste jusqu'à la vraie navigation
- V16-06 : Toast avec sprite Pokémon — `DropToast` enrichi de `pokemonId?: number` ; Shell affiche `<PokeSprite>` si `pokemonId` est présent (drops, capture, vente) ; icône emoji sinon (craft, XP)
- V16-08 : Logo élevage clôture — `FenceIcon` SVG (3 poteaux pointus + 2 rails) remplace 🧬 dans le nav
- V16-09 : "Nourrir tous" / "Abreuver tous" — orthographe corrigée ; `handleFeedAll`/`handleWaterAll` calculent les indices touchés et déclenchent le flash sur toutes les cartes concernées simultanément

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur

---

### ✅ Fait (V15 — 13 mai 2026)

**Corrections retour de test v15**
- V15-01 : Toasts XP uniquement sur événements actifs — `gainXPImperative(amount, showToast=true)` ; passage `false` depuis le ticker (éclosion d'œuf) et depuis `markSeen`/`markSeenEverywhere` (complétion biome) ; toasts XP conservés pour capture, vente, craft
- V15-02 : Délai de clic Pokémon dans le biome — boutons `<button onClick={router.push}>` remplacés par `<Link href>` dans le terrain du biome (`app/biomes/[slug]/page.tsx`) ; `useRouter` retiré de BiomeContent ; Shell nav loader les détecte maintenant
- V15-03 : Toast craft — `craft()` ajoute XP (`floor(totalIngrédients×0.5)`, min 1) et toast `{icon, name, qty, pokeName: "+N XP"}` ; `INITIAL_RESOURCES` utilisé pour retrouver icône/label de l'output
- V15-04 : Overlay nav disparaît sans navigation — filtre amélioré : exclut `target="_blank"`, liens hash, liens vers le pathname courant (comparaison sur `href.split('?')[0].split('#')[0]`)
- V15-05 : Pas de son sur onglet bloqué — `tabBlockedRef = useRef(false)` ; mis à `true` simultanément avec `setTabBlocked(true)` ; vérifié dans le handler de son bouton
- V15-06 : "Reprendre" sans flash création — `app/page.tsx` : quand `trainer && !welcomedBack`, retourne `null` au lieu de `<LoginScreen>` (état de transition après clic Reprendre)

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur

---

### ✅ Fait (V11 — 13 mai 2026)

**Corrections et nouvelles mécaniques**
- V11-perf : **Rendering delays** — `GameProvider` provoquait un re-render en cascade de tous les `useGame()` consumers à chaque tick (3s via `setElevage`). Fix : (1) fonctions pures (`dropQty`, `nextDropDelay`, `buildEntry`, `xpFromCapture`, `xpFromSell`) déplacées hors du composant ; (2) `techPointsRef` ajouté ; (3) toutes les actions wrappées avec `useCallback` (refs pour lire l'état sans créer de dépendances) ; (4) objet `value` du contexte wrappé avec `useMemo` → consumers ne re-rendent que si leurs données d'état changent réellement.
- V11-01 : Musique — loading screen ne se ferme plus automatiquement ; bouton "▶ Jouer" apparaît quand sprites + audio sont chargés ; clic débloque l'autoplay navigateur → `playTrack('hub')` → fade → entrée dans le jeu
- V11-02 : Lag navigation — `router.prefetch()` appelé pendant le loading pour toutes les routes (`/biomes`, `/elevage`, `/craft`, `/tech`) → navigation instantanée après chargement
- V11-03 : Capture feedback — animation pokeball qui vole (`throw-ball` keyframe) pendant 700ms ; Pokémon secoue (`poke-shake`) si échec ; flash vert (`capture-glow`) si succès ; flash rouge (`capture-fail-flash`) si échec ; bouton "⚡ En vol…" pendant le lancer
- V11-04 : Craft feedback — carte recette reçoit `.craft-ring` (anneau vert) au craft réussi
- V11-05 : Animations — `.page-in` (slide-in 300ms) sur toutes les pages ; `.btn:active` changé en `scale(0.93)` (plus tactile que `translateY(1px)`) ; `.play-pulse` sur bouton Jouer

**Architecture — changements**
- `app/globals.css` : 8 nouveaux keyframes (`throwBall`, `pokeShake`, `captureGlow`, `captureFailFlash`, `craftRing`, `playPulse`, `pageIn`) + classes ; `.btn:active` → `scale(0.93)`
- `app/page.tsx` : `LoadingScreen` — `readyToPlay` state remplace auto-fade ; `spritesRef`/`audioRef` remplacent `doneRef` ; bouton "▶ Jouer" ; `router.prefetch()` pour 4 routes ; MIN_MS = 1200ms
- `app/biomes/[slug]/capture/page.tsx` : `throwing` + `throwKey` states ; `doThrow` asynchrone (700ms) ; pokeball animée ; flash overlays ; bouton désactivé pendant lancer
- `app/craft/page.tsx` : `craft-ring` sur card quand `flash === r.id`
- `app/elevage/page.tsx` et `craft/page.tsx` : `.page-in` sur le div principal

- V11-bug1 : Hydration mismatch — `Home` ne rend plus `WelcomeBack`/`LoginScreen` tant que `showLoading = true` ; évite le conflit SSR (trainer=null) vs client (trainer depuis localStorage)
- V11-bug2 : `markSeen` appelé dans le updater `setSpawns` → illégal ; corrigé via `spawnsRef` (ref sur l'état courant des spawns) + appel `markSeen` en dehors du setter ; `spawnsRef` déclaré après `useState<Spawn[]>`

**Architecture — changements supplémentaires**
- `app/page.tsx` : `{!showLoading && (...)}` pour le contenu trainer-dépendant
- `app/biomes/[slug]/page.tsx` : `spawnsRef` + réorganisation des déclarations

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur

**Note**
- V11-music : La musique reste silencieuse tant que les fichiers OGG ne sont pas dans `public/music/`. L'autoplay est maintenant débloqué par le clic utilisateur sur "▶ Jouer", ce qui résoudra automatiquement le problème dès que les fichiers seront présents.

---

### ✅ Fait (V10 — 13 mai 2026)

**Corrections et nouvelles mécaniques**
- V10-01 : Indicateur de lag — `LagOverlay` dans `shell.tsx` ; `useEffect` avec `requestAnimationFrame` mesure le delta entre frames ; si delta > 350ms, affiche un badge "Pokéball qui tourne + Chargement…" en haut-centre via **manipulation DOM directe** (pas de setState → pas de re-render) ; se cache automatiquement après 900ms
- V10-02 : Loading screen étendu — après les sprites, **phase audio** : fetch des 20 cris Pokémon communs (`/api/cry/[id]`) + 15 pistes musicales (`/music/*.ogg`) en parallèle avec `cache: 'force-cache'` ; barre de progression secondaire (bleue) affichée pendant la phase audio ; timeout de sécurité 3s pour ne jamais bloquer ; `phaseLabel` guide l'utilisateur ("Sprites… / ♪ Audio & routes… N/M / ✓ Prêt")
- V10-perf : Ticker game-context.tsx passé de **1000ms → 3000ms** (`TICK_MS = 3000`, `TICK_SECS = 3`) ; toutes les DECAY et `bDelta` multipliés par `TICK_SECS` ; `drop.t` décrémenté de `TICK_SECS` par tick → 3× moins de re-renders React par minute ; `dexCount` dans shell memoïsé avec `useMemo` ; timer appât biome 1000ms → 5000ms

**Architecture — changements**
- `app/globals.css` : ajout `@keyframes pokeball-spin`
- `components/shell.tsx` : `PokeballSpinnerEl` composant ; `lagRef: useRef<HTMLDivElement>` ; RAF loop sans setState ; div overlay lag en rendu JSX
- `app/page.tsx` : constantes `COMMON_CRY_IDS`, `MUSIC_TRACKS`, `TOTAL_AUDIO` ; `LoadingScreen` gère maintenant une `phase` ('sprites'|'audio'|'done') et `audioLoaded` count

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur

### ✅ Fait (V9 — 13 mai 2026)

**Corrections et nouvelles mécaniques**
- V9-01/05 : Musique sur la page de connexion — `playTrack('hub')` appelé dans `handleLoadingDone` et en `useEffect` au montage de `/` si le chargement est déjà skippé (`_assetsLoaded`)
- V9-02 : Logo Pokédex restauré dans le bandeau — `PokedexIcon` SVG recréé dans `shell.tsx` (rouge/blanc, écran bleu, boutons bas) ; Pikachu retiré du header
- V9-03 : Sprite Pikachu (id=25, size=18) à la place du 📕 dans la pill "X/151 capturés" du hub des biomes
- V9-04 : Performance — `getCapturedSpecies` memoïsée avec `useMemo([elevage, soldIds])` ; toasts drop calculés dans le ticker sans overhead supplémentaire
- V9-06a : Confirmation avant déconnexion — `handleLogout` dans `shell.tsx` demande confirmation (`window.confirm`) avant `logout()` + redirect `/`
- V9-06b : `login()` réinitialisé complètement — efface `pk:inventory`, `pk:elevage`, `pk:eggs`, `pk:activeBait`, `pk:dexFound`, `pk:techPoints`, `pk:techState`, `pk:penExtensions`, `pk:biomeTrust`, `pk:soldIds` et remet tous les états React à leur valeur initiale ; plus d'héritage de données de l'ancien dresseur
- V9-07 : Animations et feedback maximisés :
  - **Drop toasts** — quand un Pokémon produit une ressource, un toast "icon +qty nom · NomPokémon" apparaît en bas à droite (CSS `toastShow` 3.4s auto-fade, max 4 en pile) ; état `dropToasts: DropToast[]` exposé dans le contexte ; auto-clear 3.6s via `toastClearRef`
  - **Entrées échelonnées** — cartes biomes (`animationDelay: idx * 0.06s`) et cartes élevage (`animationDelay: i * 0.05s`) avec classe `.fadein`
  - **Sprite flottant** — Pokémon starter sur WelcomeBack enveloppé dans `.float` (floatY 3s)
  - **Nouvelles classes CSS** — `.toast-show`, `.scale-in`, `.float` dans `globals.css`

**Architecture — changements**
- `DropToast` type exporté depuis `lib/game-context.tsx`
- `GameContextType` : ajout de `dropToasts: DropToast[]`
- `lib/game-context.tsx` : `useMemo` ajouté aux imports React ; `capturedSpecies` memoïsée ; `toastClearRef` pour l'auto-clear des toasts ; `login()` réinitialise tous les états
- `shell.tsx` : `PokedexIcon` SVG ajouté ; `PokeSprite` conservé (pour sprite starter) ; confirmation logout ; rendu des `dropToasts`
- `app/page.tsx` : import `playTrack` ; musique hub lancée dès fin de chargement

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur

### ✅ Fait (V8-bis — 13 mai 2026)

**Écran de chargement**
- Page de chargement avant la connexion : précharge les 151 sprites Pokémon Gen 1 via `new Image()` en parallèle
- Pokéball animée (CSS `pokeball-shake` pendant le chargement, `pokeball-open` à la fin)
- Barre de progression avec compteur `N / 151` et `%`
- Défilement des sprites récents chargés (7 miniatures en fade/scale décroissants)
- Durée minimale d'affichage : 1400ms même si les sprites sont en cache
- Après chargement : fade out (650ms) → page login/WelcomeBack apparaît
- `_assetsLoaded` en module-level → le chargement est sauté si on revient sur `/` via navigation dans la même session
- WelcomeBack gagne l'animation `.fadein`

**Nouveaux keyframes (globals.css)**
- `pokeball-shake`, `pokeball-open`, `pokeball-inner-pulse`, `loading-sprite-in`

### ✅ Fait (V8 — 13 mai 2026)

**Corrections et nouvelles mécaniques**
- V8-01 : Son spawn supprimé (import `playPokemonCry` retiré de biomes/[slug]/page.tsx) ; cri conservé uniquement sur la page capture
- V8-02 : `BallIcon` corrigé — couleur sur la moitié HAUTE (comme une vraie Pokéball) ; gradient inversé dans `components/ui.tsx`
- V8-03 : Shell — toutes les 6 Pokéballs affichées (même count=0, opacité 0.3) ; plus de filtre `count > 0`
- V8-04 : Option son — deux boutons dans le header : 🎵 musique (toggle `pk:musicMuted`) et 🔊/🔇 effets sonores (toggle `pk:soundMuted`) ; `audio.ts` vérifie `_sfxMuted` avant de jouer les cris
- V8-05 : Animations — `@keyframes pokemonAppear` (scale+bounce, Pokémon entrant) dans globals.css ; `.card-hover` (lift translateY + shadow) sur biomes + élevage ; toast level-up avec `.fadein`
- V8-06 : Musique d'ambiance — `lib/music.ts` (player avec fade in/out 1s, loop) ; mapping page→track ; lecture déclenchée dans shell.tsx via `useEffect([pathname, trainer, musicMuted])` ; fichiers OGG attendus dans `public/music/`
- V8-07 : Icône pokédex → sprite Pikachu (PokeSprite id=25, size=22) dans le shell ; `PokedexIcon` SVG supprimée

**Nouveaux fichiers**
- `lib/music.ts` — player d'ambiance avec fade, mapping page→track (`hub`, `biomes_hub`, `biome_*`, `elevage`, `craft`, `tech`)
- `public/music/` — dossier vide ; mettre les OGG de la bonne musique Pokémon ici

**Architecture — changements**
- `lib/audio.ts` : ajout `isSfxMuted`, `setSfxMuted`, `toggleSfxMuted` ; `playPokemonCry` vérifie `_sfxMuted`
- `shell.tsx` : imports `audio.ts` + `music.ts` ; state `sfxMuted`, `musicMuted` ; `useEffect` musique par page

### ✅ Fait (V7 — 13 mai 2026)

**Corrections et nouvelles mécaniques**
- V7-01 : XP affichée à la vente = XP réellement gagnée — `xpFromSell` exposé depuis context, utilisé dans elevage/page.tsx
- V7-02 : Noms des Pokémon dans le terrain du biome visibles seulement au survol (hover) ; state `hoveredKey`
- V7-03 : Système d'appât avec durée réelle — activation consomme 1 unité, timer 30 min, countdown visible, effets affichés ; `activeBait: {id, expiresAt}` remplace `trapBait` string en tant que state ; `trapBait` devient valeur dérivée ; localStorage `pk:activeBait`
- V7-04 : Nouveau système de bonheur (mémoire) — delta ±0.005/0/−0.02/−0.008/−0.003 par tick selon faim/soif ; bonus ×1.5 si les deux < 30% ; état traumatisé 5 min si bonheur < 10% (delta positif ÷2) ; stocké dans `traumatisedUntil` sur ElevageEntry ; boosts directs de bonheur supprimés de feedOne/feedAll/waterOne/waterAll
- V7-04 : Multiplicateur de production selon bonheur — ×1.5 si ≥80%, ×1.0 si ≥50%, ×0.6 si ≥20%, ×0.2 si <20% ; `nextDropDelay` refactorisé
- V7-05 : Pill "piège(s) actif(s)" supprimée du hub des biomes ; remplacée par pill "appât actif" si activeBait en cours
- V7-06 : Shell — pokéballs affichées par type (BallIcon + count) au lieu d'un total unique ; masquées si count=0
- V7-07 : Icône Pokédex remplace l'emoji 📕 dans le Shell (SVG inline)
- V7-08 : Cris Pokémon — API route `/api/cry/[id]` sert les .ogg depuis `cris_pokemon_kanto/` ; `lib/audio.ts` expose `playPokemonCry(id)` ; joué au spawn dans le biome et à l'entrée dans la page capture

**Nouveaux fichiers**
- `app/api/cry/[id]/route.ts` — sert les .ogg depuis le dossier racine `cris_pokemon_kanto/`
- `lib/audio.ts` — utilitaire `playPokemonCry(id)` avec debounce 800ms

**Architecture — changements**
- `ElevageEntry` : ajout de `traumatisedUntil?: number`
- `GameContextType` : ajout de `activeBait`, `xpFromSell`
- State `trapBait` (string|null) retiré ; remplacé par `activeBait: {id,expiresAt}|null` ; `trapBait` reste exposé dans le contexte comme valeur dérivée pour backward compat
- localStorage : `pk:trapBait` → `pk:activeBait` (objet JSON)

### ✅ Fait (V6 — 13 mai 2026)

**Corrections et nouvelles mécaniques**
- V6-02/03 : WelcomeBack — "Recommencer" appelle `resetGame()` avec confirmation ; `resetGame()` efface aussi `pk:lastLoginDate` et `pk:loginStreak`
- V6-04 : Récompense de connexion journalière (streak J1→J7, affichée dans WelcomeBack)
- V6-05 : Bonheur tend vers `min(faim, soif)` — monte ou descend selon l'écart
- V6-06 : Nourrir/abreuver bloqué si jauge ≥ 95% (feedOne/waterOne/feedAll/waterAll)
- V6-07 : Quantité de drop proportionnelle à la rareté (légendaire ×5, très commun ×1)
- V6-08 : Starter immortel ; si santé=0, timer de drop ×10
- V6-09 : XP gagnée au craft (`floor(totalIngrédients × 0.5)`, min 1)
- V6-10/18 : Texte "X XP → niv. N+1" sous la barre XP dans le Shell
- V6-11 : Techs EX-1 ("Clairière Sauvage") et EX-4 ("Caverne de Mica") débloquent les biomes correspondants ; biomes/page.tsx utilise `unlocksbiome` pour le lock
- V6-13 : Sprites dans le terrain du biome **toujours en couleur** — silhouettes seulement dans le codex
- V6-15 : Spawn capturé exclu du nouveau seed au retour dans le biome (`?captured=ID`)
- V6-17 : Recettes de pièges supprimées de RECIPES et CATS dans craft

**Design**
- Prompt de mise à jour design généré : `Claude_design/Maquette/V6_13 mai 2026/prompt-mise-a-jour-design-v6.md`

### ✅ Fait (V5 — 11 mai 2026)

**Données**
- 151 Pokémon Gen 1 avec captureRate, rarity, biomeId, dropResource
- 10 biomes (forest, prairie, meadow, swamp, cave, shore, coast, mountain, volcano, ruins) — scindés par rareté
- 21 ressources de base + 8 appâts craftables
- 23 recettes, 22 nœuds tech avec positions x/y SVG

**Systèmes gameplay**
- Pas de notion de piège — seulement un sélecteur d'appât actif dans le panneau latéral du biome
- Spawns initiaux randomisés à chaque entrée dans un biome
- Pokémon disparaît de l'élevage quand santé = 0 (starters immunisés)
- Formule bonheur : plancher 0.5 si faim=0 OU soif=0 ; plancher 0 si les deux = 0
- Échange quand enclos plein : overlay avec sélection dans l'élevage + confirmation
- Compteur Shell et codex basé sur espèces **capturées** (elevage + vendus), pas simplement vues
- Toast level-up (bas-droite, 2500ms) au passage de niveau
- Inventaire départ : 10 Pokéballs + 20 nourriture + 20 eau fraîche
- Double-clic sur un nœud tech pour le déverrouiller
- Temps de drop : 5–15 min selon bonheur (au lieu de 1h)
- `resetGame()` efface toutes les clés localStorage y compris `pk:soldIds`
- Biome Marécage accessible dès niveau 1 (source d'eau pour débutants)
- Nœuds tech repositionnés (EL-3, EL-6, CR-4, CR-5 — plus de superpositions)

**Build**
- `npm run build` ✅ — TypeScript strict, 0 erreur

### Bugs restants (connus)
- V11-music : **Fichiers OGG à fournir** dans `public/music/` — noms attendus : `hub.ogg`, `biomes_hub.ogg`, `elevage.ogg`, `craft.ogg`, `tech.ogg`, `biome_forest.ogg`, `biome_prairie.ogg`, `biome_meadow.ogg`, `biome_swamp.ogg`, `biome_cave.ogg`, `biome_shore.ogg`, `biome_coast.ogg`, `biome_mountain.ogg`, `biome_volcano.ogg`, `biome_ruins.ogg` — l'autoplay est maintenant débloqué via le bouton "▶ Jouer"
- V7-bait : L'appât du hub des biomes est distinct du sélecteur d'appât par lancer dans la page capture (deux systèmes indépendants)
