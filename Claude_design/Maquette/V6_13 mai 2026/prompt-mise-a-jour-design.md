# Pokénclos — Prompt de mise à jour de la maquette design

Tu vas régénérer la maquette `screens.jsx` de Pokénclos pour qu'elle reflète **exactement** l'implémentation actuelle (V5, build ✅).

La maquette précédente (V2) est obsolète. Ce prompt décrit l'état réel du code — reproduis fidèlement chaque écran.

---

## Règles générales

- Framework de la maquette : React JSX autonome (un seul fichier, pas de Next.js)
- Tokens CSS injectés en `<style>` dans le composant racine
- Navigation entre écrans via un état `screen` local (`useState`)
- Données mockées localement (pas d'imports externes)
- Reproduire les couleurs, typographies, layouts et comportements réels

---

## Tokens CSS à utiliser

```css
--bg: #f7f5f0;
--panel: #ffffff;
--ink: #1c1a16;
--ink2: #5b564c;
--ink3: #8a8478;
--line: rgba(28,26,22,0.08);
--line2: rgba(28,26,22,0.16);
--accent: #c96442;
--green: #6a9b5a;
--amber: #d49a3a;
--red: #c45a4a;
--blue: #5a7fb0;
--font-display: 'Fraunces', serif;
--font-body: 'Inter Tight', sans-serif;
```

Classes utilitaires existantes : `.btn`, `.btn.primary`, `.btn.accent`, `.btn.ghost`, `.card`, `.pill`, `.pill.solid`, `.gauge`, `.gauge.ok/.warn/.crit`, `.label`, `.display`, `.tab-num`, `.silhouette`, `.grid-bg`, `.glow`, `.pulse`, `.fadein`, `.scrolly`, `.app-shell`, `.app-main`

---

## Écran 1 — Connexion (`/`)

**Cas A — Pas de sauvegarde** :
- Fond `--bg`, centré verticalement
- En-tête : label `POKÉNCLOS` (uppercase, `--ink3`), h1 `Bienvenue, dresseur.` (Fraunces 40px), sous-titre `Capturez les. Élevez les. Aucun combat — tout est dans la patience.`
- Card blanche avec :
  - Label `Nom du dresseur` + input texte
  - Label `Choisissez votre Pokémon de départ` + grille 3 colonnes de starters (sprite 96px, nom Fraunces 18px, TypeChips, bordure `--ink` si sélectionné)
  - Bouton `Commencer l'aventure →` (`.btn.primary`, full width, désactivé si nom vide)
- Footer : `Profil sauvegardé localement · aucun compte requis` (`--ink3`, 12px)

**Cas B — Sauvegarde existante** (WelcomeBack) :
- Card centrée (440px max), sprite starter 140px, label `BON RETOUR`, h2 `[Nom] !`, texte `Votre [starter] vous attend.`
- 2 boutons côte à côte : `Reprendre →` (`.btn.primary`) + `Recommencer` (`.btn.ghost`)

---

## Shell (présent sur toutes les pages protégées)

Header fixe (`.app-shell`) avec :

**Gauche** : Logo carré "P" fond `--ink` + texte `Pokénclos` (Fraunces 16px) + pill `idle · sans combat`

**Nav** (après logo, gap 2px) : 4 liens `.btn.ghost` — `🗺️ Biomes`, `🧬 Élevage`, `⚗️ Atelier`, `🔮 Tech` — fond `var(--line)` sur le lien actif

**Droite — Stats** (flex row, gap 14px, 13px) :
- `📕 [N] /151` (compteur espèces capturées dans élevage + vendues)
- `⚪ [N]` (total balls)
- `✦ [N] pts` (points tech)

**Droite — Trainer** (séparé par `border-left: 1px solid var(--line)`) :
- Sprite starter 28px
- Nom (600, 13px, lineHeight 1) + `Niv. [N] · Dresseur` (11px, `--ink3`)
- Barre XP : 72px large, 3px haute, fond `--line2`, fill `--accent`, transition width 0.4s
- Bouton `↩` (`.btn.ghost`, déconnexion)

**Toast level-up** (`.fadein`, position fixed bottom-right 32px, fond `--accent`, blanc, Fraunces 18px 700, borderRadius 14, shadow) :
`Niveau [N] ! · +1 pt tech` — visible 2500ms au passage de niveau

---

## Écran 2 — Liste des biomes (`/biomes`)

Header de page :
- Label `Carte du monde`, h1 `Choisir un biome` (Fraunces 32px)
- Sous-titre : `[HH]h00 · [Jour/Nuit]` (gameHour temps réel)
- Pills flottantes droite : `⏱ [N] piège[s] actif[s]` + `📕 [N] / 151 capturés`

Grille 3 colonnes, gap 18px. Chaque biome = card overflow:hidden :

**Bandeau couleur (h: 96px)** : gradient linéaire 135° des couleurs du biome, `.grid-bg` overlay opacity 0.16
- Top-left : heures optimales `HHh–HHh` + météo
- Top-right (si verrouillé) : pill `🔒 Niv. [N]`
- Bottom-right : jusqu'à 3 TypeChips

**Corps de la card (padding 14px 16px 16px)** :
- Nom du biome (Fraunces 18px) + compteur `[N]/[total] capturés` (tab-num 12px `--ink3`)
- Si déverrouillé : jauge Confiance avec label + pourcentage
- Grille de miniatures (8 premiers Pokémon, 40×40 fond `--bg` border `--line`, sprite 36px, **silhouette** si espèce pas encore capturée) + pill `+N` si plus de 8

Biomes verrouillés : opacity 0.55, cursor not-allowed, pas de lien

**10 biomes** (dans l'ordre) :
| id | Label | unlockLevel |
|----|-------|-------------|
| forest | Forêt Émeraude | 0 |
| prairie | Prairie Dorée | 0 |
| cave | Caverne de Mica | 4 |
| swamp | Marécage Brumeux | 6 |
| coast | Côte Rocheuse | 8 |
| mountain | Montagne Neigeuse | 10 |
| volcano | Volcan Ardent | 10 |
| ruins | Ruines Oubliées | 12 |

---

## Écran 3 — Intérieur du biome (`/biomes/[slug]`)

Layout grid `1fr 280px`, gap 18px.

**Terrain (card gauche, minHeight 520px)** :
- Fond : gradient vertical des couleurs du biome + `.grid-bg` opacity 0.4
- En-haut-gauche : label `Biome` + nom du biome (Fraunces 26px)
- 4–6 spawns positionnés aléatoirement (position absolute, left/top en %) :
  - Sprite 92px, **toujours en couleur** (jamais en silhouette dans le terrain)
  - Nom (Fraunces 13px) ou `???` si pas encore vu dans le codex
  - TypeChips si vu, sinon pill `non vu`
  - Clic → navigue vers l'écran de capture
- Rotation des spawns toutes les ~2.4s (un part, un autre arrive)

**Pills info (top-right header)** : `[HH]h00` · météo · `Confiance [N]%` · `🌙 Nuit` ou `☀️ Jour`

**Panneau latéral droit** (flex col, gap 14px) :

1. **Apparitions récentes** : liste des 4 premiers spawns, sprite 32px + nom + bouton `Capturer`

2. **Appât actif** : bouton `∅ Aucun appât` + un bouton par appât en stock (`r.category === 'bait' && r.qty > 0`), sélection toggle, affiche `icon label ×qty`. Si rien en stock : message `Craftez des appâts...`

3. **Types du biome** : TypeChips + `Optimal : HHh–HHh`

4. **Codex du biome** (fond `--bg`, border dashed) : sprites 28px de tous les Pokémon du biome, **silhouette** si espèce jamais capturée (basé sur `getCapturedSpecies()`) + compteur `[N]/[total] capturés`

---

## Écran 4 — Capture (`/biomes/[slug]/capture?target=ID`)

Layout grid `1fr 360px`, gap 24px.

**Scène gauche (card, minHeight 460px)** :
- Fond : radial-gradient couleurs du biome + `.grid-bg` opacity 0.25
- Centre : sprite 260px + nom (Fraunces 34px) + TypeChips + pill rareté + ressource droppée (`icon label`)
- Overlay résultat (si lancé) : fond semi-transparent, blur 2px :
  - **Succès** : `Capturé !` (Fraunces 48px) + `[nom] a rejoint votre élevage. (+N XP)` + boutons `Aller à l'élevage` / `Retour au biome`
  - **Échec** : `Évadé...` + `Réessayez avec une meilleure ball.` + boutons `Continuer` / `Retour au biome`
  - **Enclos plein** (swap) : `Enclos plein !` + liste scrollable des Pokémon en élevage (sauf starter) avec nom + santé, sélection, + boutons `Relâcher [nouveau]` / `Confirmer l'échange` (disabled si rien sélectionné)

**Sélecteur droit** (flex col, gap 14px) :

1. **Conditions** : pills `🌙 Nuit` / `☀️ Jour`, météo, appât actif avec multiplicateur

2. **Choisir un appât** : grille 3 colonnes — bouton `∅ Aucun ×1.0` + un bouton par appât en stock (icon, nom 10px, mult `×N.N`, qty `·N`), bordure `--ink` si sélectionné

3. **Choisir une Ball** : header avec label + `attente Ns` (tab-num), liste verticale :
   - Chaque ball : card avec BallIcon 26px + nom 14px 600 + pourcentage taux de capture + Gauge (ok/warn/crit) + `×N en stock`
   - Disabled si count = 0 (opacity 0.45)
   - Formule taux = `captureRate/255 × ballMult × baitMult × techCA1Bonus` (max 95%)

4. Footer : `Laisser partir` (`.btn.ghost`) + `Lancer [ball] · N%` (`.btn.accent`, disabled si 0 en stock)

**Temps d'attente** affiché en secondes, incrémenté toutes les secondes → influence Chrono Ball (×1.0 + 0.1 par minute, max ×4.0)

---

## Écran 5 — Élevage (`/elevage`)

Header : label `Enclos`, h1 `Élevage · [N]/[cap]`, sous-titre `Nourrir · abreuver · récolter.`

Actions droite :
- `🫐 Nourrir tout ×[N]` (`.btn`, disabled si oran = 0)
- `💧 Abreuver tout ×[N]` (`.btn`, disabled si water = 0)
- `+ Étendre l'enclos` (`.btn.primary`) + sous-texte coût `🪨×N + 🌰×N + 🕸️×N → +6 places` (si tech EL-7 active : `−30% (EL-7)` en vert)

**État vide** : card centrée, emoji 🧬, `L'enclos est vide`, texte d'aide

**Grille 4 colonnes** (sinon) :
Chaque card Pokémon :
- Badge `! urgent` (`.pill.pulse` fond `--red`) si faim < 15% ou soif < 15% ou santé < 35%
- En-tête : sprite 56px dans box 64×64 + nom (Fraunces 17px) + icône genre `♂` (bleu) / `♀` (rouge) + sous-nom espèce 11px `--ink3` + TypeChips
- 4 jauges : Faim 🫐, Soif 💧, Bonheur ⭐, Santé ❤️ — chacune avec icon, Gauge, valeur `[N]%`
- Panneau drop : fond `--bg`, borderRadius 8, icon + nom ressource (12px 600) + countdown `prochain · Xm Xs`
- 3 boutons : `🫐` feedOne + `💧` waterOne + `Vendre` (`.btn.ghost` rouge, hidden pour starter)

**Section Incubation** (si eggs > 0) :
Grille 4 colonnes d'œufs : sprites parents 36px + 🥚 + nom `Œuf` + countdown + Gauge de progression

---

## Écran 6 — Craft (`/craft`)

Header : label `Atelier`, h1 `Craft`, sous-titre `Transformez vos ressources en outils.`

**Inventaire** (card horizontale scrollable) : tous les items avec qty > 0 (sauf category='bait'), format `icon label ×N`

**Filtre catégories** : 5 onglets (`.btn.ghost`, actif = fond `--line`) — `Tout`, `Appâts`, `Pokéballs`, `Élevage`, `Pièges`

**Grille recettes** (3 colonnes) : chaque RecipeCard :
- Header (pill category colorée) + nom (Fraunces 18px) + effet (13px `--ink2`)
- Si locked (unlockedBy non débloqué) : pill `🔒 [techId]` — PAS de bouton
- Si unlocked :
  - Ingrédients : liste avec icon + label + `N/stock` (vert si suffisant, rouge sinon)
  - Produit : `→ icon label ×N` + badge `En stock (×N)` si qty > 0
  - Bouton `Crafter ×1` (`.btn.primary`, disabled si ressources insuffisantes)
  - Animation flash vert sur la card au craft réussi

---

## Écran 7 — Arbre de technologies (`/tech`)

Header : label `Recherche`, h1 `Technologies`, sous-titre `Investissez vos points pour progresser.`

Stat droite : `✦ [N] points disponibles`

**SVG interactif** (largeur 100%, height ~540px, fond `--panel`, borderRadius 12) :

4 branches colorées avec label + icône :
- `🗺️ Exploration` (#5a7fb0)
- `🧬 Élevage` (#6a9b5a)
- `🔮 Capture` (#c96442)
- `⚗️ Craft` (#d49a3a)

Lignes de connexion entre nœuds (`requires`) colorées par branche, opacity 0.35

Chaque nœud : cercle 38px
- `lock` : fond `--line2`, texte `--ink3`, opaque
- `avail` : fond blanc, bordure branche 2px, texte `--ink`, cursor pointer (double-clic pour débloquer)
- `on` : fond plein couleur branche, texte blanc

Au survol d'un nœud `avail` : tooltip (card absolue) avec label, effet, coût `✦N pts`

Double-clic sur nœud `avail` si assez de points → passe à `on` + points déduits

---

## Données mockées pour la maquette

```js
const MOCK_TRAINER = { name: 'Érika', starter: 1, xp: 45, level: 3 }
const MOCK_INVENTORY = {
  balls: [
    { id:'pokeball',  name:'Poké Ball',  count:8,  mult:1.0, color:'#e05a5a', note:'Standard' },
    { id:'superball', name:'Super Ball', count:2,  mult:1.5, color:'#5a7fb0', note:'×1.5' },
    { id:'hyperball', name:'Hyper Ball', count:0,  mult:2.0, color:'#d4a82a', note:'×2.0' },
    { id:'nightball', name:'Nuit Ball',  count:1,  mult:'×3.0 (nuit)', color:'#4a3a6a', note:'Nuit uniquement' },
    { id:'chronoball',name:'Chrono Ball',count:0,  mult:'×1.0→×4.0', color:'#6a9b8a', note:'+0.1/min' },
    { id:'floreball', name:'Flore Ball', count:1,  mult:2.5, color:'#8a9b5a', note:'Forêt/Prairie' },
  ],
  resources: [
    { id:'oran',   label:'Baie Oran',      icon:'🫐', qty:12, category:'nourriture' },
    { id:'water',  label:'Eau fraîche',    icon:'💧', qty:8,  category:'boisson' },
    { id:'leaf',   label:'Feuille sèche',  icon:'🍂', qty:5,  category:'materiau' },
    { id:'stone',  label:'Éclat de pierre',icon:'🪨', qty:3,  category:'mineral' },
    { id:'bait_oran', label:'Appât Oran',  icon:'🟦', qty:2,  category:'bait' },
  ],
}
const MOCK_ELEVAGE = [
  { id:1, nick:'Bulbi', faim:0.8, soif:0.6, bonheur:0.7, sante:1.0, gender:'M', isStarter:true,  drop:{ icon:'🍂', name:'Feuille sèche',   t:420 } },
  { id:25,nick:'Pika',  faim:0.3, soif:0.2, bonheur:0.4, sante:0.9, gender:'F', isStarter:false, drop:{ icon:'⚡', name:'Charge élec.',    t:180 } },
  { id:52,nick:'Miaou', faim:1.0, soif:0.9, bonheur:0.9, sante:1.0, gender:'M', isStarter:false, drop:{ icon:'🥩', name:'Viande séchée',   t:600 } },
]
const MOCK_BIOMES = [
  { id:'forest',  label:'Forêt Émeraude',  unlockLevel:0,  unlocked:true  },
  { id:'prairie', label:'Prairie Dorée',   unlockLevel:0,  unlocked:true  },
  { id:'cave',    label:'Caverne de Mica', unlockLevel:4,  unlocked:false },
  { id:'swamp',   label:'Marécage Brumeux',unlockLevel:6,  unlocked:false },
]
const MOCK_TECH_STATE = {
  'EX-1':'avail', 'EX-2':'lock', 'EL-1':'on', 'EL-2':'avail',
  'CA-1':'avail', 'CR-1':'lock',
}
```

---

## Navigation entre écrans

```js
const [screen, setScreen] = useState('home') // home | biomes | biome | capture | elevage | craft | tech
const [biomeSlug, setBiomeSlug] = useState('forest')
const [captureTarget, setCaptureTarget] = useState(1)
```

Reproduire chaque route comme un composant séparé dans le même fichier JSX.

---

## Checklist finale

- [ ] Tous les écrans sont présents (7 écrans + WelcomeBack)
- [ ] Le Shell est identique sur les écrans 2 à 7
- [ ] Le toast level-up s'affiche en bas-droite
- [ ] Les silhouettes : jamais dans le terrain du biome, seulement dans le codex
- [ ] L'overlay d'échange s'affiche quand enclos plein
- [ ] La barre XP est visible dans le Shell (3px, fond `--line2`, fill `--accent`)
- [ ] Aucune notion de "piège" dans le craft (catégorie Pièges peut rester mais vide en pratique)
- [ ] Le WelcomeBack affiche bien 2 boutons : `Reprendre` + `Recommencer`
