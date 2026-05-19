# Pokénclos — Mise à jour maquette V6

Régénère `screens.jsx` pour qu'il reflète **l'état exact du code V6** (build ✅).
La version précédente (V5) est obsolète sur 8 points listés ci-dessous.

---

## Ce qui a changé depuis la maquette V5

### 1. Écran d'accueil — WelcomeBack

**Avant :** 2 boutons `Reprendre` + `Recommencer`

**Après :** idem + carte de récompense journalière si c'est une nouvelle journée :
```
┌─────────────────────────────────────────────┐
│  🎁 RÉCOMPENSE JOUR {N}  (titre doré)       │
│  🪨×{N}   🫐×{N}   [Super Ball ×1]          │
└─────────────────────────────────────────────┘
```
- Fond : `linear-gradient(135deg, #d49a3a22, #d49a3a11)`, border `#d49a3a55`, borderRadius 12
- Titre : 12px, weight 700, couleur `#d49a3a`, letterSpacing 0.08em
- Pills normales avec les quantités
- La carte n'apparaît que si `dailyRewardInfo !== null`
- Streak J1→J5 : pierres+oran croissants ; J6 : +1 Super Ball ; J7 : +1 Hyper Ball

---

### 2. Shell — barre XP

**Avant :** barre XP 3px sans texte

**Après :** barre XP + texte sous la barre :
```
Niv. 3 · Dresseur
████░░░░░░ (barre)
42 XP → niv. 4     ← NOUVEAU (10px, --ink3)
```
Texte : `{xpToNext - xp} XP → niv. {level + 1}` — 10px, `--ink3`

---

### 3. Carte de biome — badge de verrouillage

**Avant :** `🔒 Niv. {N}` pour tous les biomes verrouillés

**Après :**
- Clairière Sauvage → `🔒 Tech EX-1` (déverrouillée par tech, pas par niveau)
- Caverne de Mica → `🔒 Tech EX-4`
- Côte Rocheuse, Montagne, Volcan, Ruines → `🔒 Niv. {N}` (inchangé)

---

### 4. Arbre de technologies — nœuds EX-1 et EX-4 renommés

| ID | Avant | Après |
|----|-------|-------|
| EX-1 | Biome +1 | Clairière Sauvage |
| EX-4 | Biome +2 | Caverne de Mica |

Effets mis à jour :
- EX-1 : `Débloque l'accès à la Clairière Sauvage.`
- EX-4 : `Débloque l'accès à la Caverne de Mica.`

---

### 5. Terrain du biome — sprites toujours en couleur

**Avant :** sprite en silhouette (noir) si l'espèce n'avait jamais été vue

**Après :** sprites **toujours en couleur** dans le terrain de jeu

- Nom : `???` si l'espèce n'a jamais été **capturée** (elevage + vendus)
- TypeChips visibles seulement si capturé ; sinon pill `inconnu`
- Le codex (panneau latéral bas) conserve les silhouettes basées sur `getCapturedSpecies()`

---

### 6. Élevage — boutons nourrir/abreuver désactivés à ≥ 95%

**Avant :** désactivé uniquement si stock = 0

**Après :** désactivé aussi si la jauge ≥ 95% (`opacity: 0.4, cursor: not-allowed`)
- Bouton 🫐 désactivé si `faim >= 0.95`
- Bouton 💧 désactivé si `soif >= 0.95`

---

### 7. Craft — onglet Pièges supprimé + badge XP

**Avant :** 5 onglets (Tout, Appâts, Pokéballs, Élevage, **Pièges**)

**Après :** 4 onglets (Tout, Appâts, Pokéballs, Élevage)

Les 3 recettes de pièges (`trap_basic`, `trap_strong`, `trap_spec`) n'existent plus.

Au craft réussi : flash `✓ Crafté` sur la card (déjà présent) + l'XP gagnée est affichée dans la barre shell.

---

### 8. Règles de gameplay visibles dans l'UI (pas de changement visuel fort, mais comportements)

- **Bonheur** : tend naturellement vers `min(faim, soif)` — les jauges se reflètent mieux
- **Drops** : les Pokémon rares/légendaires produisent 2–5 ressources par drop (légendaire ×5)
- **Starter mort** : reste dans l'élevage mais avec un timer de drop ×10 (badge warning possible)

---

## Données mockées mises à jour

```js
// Récompense journalière (J3 dans la maquette)
const MOCK_DAILY_REWARD = { streak: 3, stone: 6, oran: 6 }

// Techs EX-1/EX-4 renommées
const MOCK_TECH_STATE = {
  'EX-1': 'on',    // Clairière Sauvage — débloquée
  'EX-2': 'avail',
  'EX-3': 'avail',
  'EX-4': 'lock',  // Caverne de Mica — verrouillée
  'EX-5': 'lock',
  'EL-1': 'on',
  'EL-2': 'avail',
  'CA-1': 'avail',
  'CR-1': 'lock',
}

// Biomes (liste mise à jour pour l'affichage des badges)
const MOCK_BIOMES = [
  { id:'forest',   label:'Forêt Émeraude',    locked:false,  lockLabel:null },
  { id:'prairie',  label:'Prairie Dorée',     locked:false,  lockLabel:null },
  { id:'meadow',   label:'Clairière Sauvage', locked:false,  lockLabel:'Tech EX-1' }, // débloqué car EX-1 est 'on'
  { id:'swamp',    label:'Marécage Brumeux',  locked:false,  lockLabel:'Niv. 1' },
  { id:'cave',     label:'Caverne de Mica',   locked:true,   lockLabel:'Tech EX-4' },
  { id:'shore',    label:'Plage de Sable',    locked:true,   lockLabel:'Niv. 4' },
  { id:'coast',    label:'Côte Rocheuse',     locked:true,   lockLabel:'Niv. 8' },
  { id:'mountain', label:'Montagne Neigeuse', locked:true,   lockLabel:'Niv. 9' },
  { id:'volcano',  label:'Volcan Ardent',     locked:true,   lockLabel:'Niv. 9' },
  { id:'ruins',    label:'Ruines Oubliées',   locked:true,   lockLabel:'Niv. 11' },
]

// Élevage avec Pokémon légendaire pour illustrer drops×5
const MOCK_ELEVAGE = [
  { id:1,   nick:'Bulbi',    faim:0.97, soif:0.60, bonheur:0.60, sante:1.0, gender:'M', isStarter:true,  drop:{ icon:'🍂', name:'Feuille sèche',    t:420, qty:1 } },
  { id:25,  nick:'Pika',     faim:0.30, soif:0.20, bonheur:0.20, sante:0.9, gender:'F', isStarter:false, drop:{ icon:'⚡', name:'Charge élec.',     t:180, qty:1 } },
  { id:146, nick:'Sulfura',  faim:0.80, soif:0.75, bonheur:0.75, sante:1.0, gender:'N', isStarter:false, drop:{ icon:'🔥', name:'Braise ardente',   t:900, qty:3 } },
]
// Note: Bulbi a faim=0.97 → bouton 🫐 désactivé (opacity 0.4)
```

---

## Checklist des changements à intégrer dans screens.jsx

- [ ] **WelcomeBack** : afficher la carte récompense dorée si `dailyReward !== null`
- [ ] **Shell** : texte `{N} XP → niv. {N+1}` sous la barre XP (10px, --ink3)
- [ ] **Biome card** : badge `🔒 Tech EX-1` / `🔒 Tech EX-4` pour meadow/cave
- [ ] **Tech tree** : nœuds EX-1 et EX-4 avec nouveaux labels
- [ ] **Biome terrain** : sprites TOUJOURS en couleur (supprimer `silhouette` props sur spawns)
- [ ] **Biome terrain** : nom `???` + pill `inconnu` si pas encore capturé (≠ simplement vu)
- [ ] **Élevage** : bouton 🫐 opacity 0.4 si `faim >= 0.95`
- [ ] **Élevage** : bouton 💧 opacity 0.4 si `soif >= 0.95`
- [ ] **Craft** : seulement 4 onglets (Tout, Appâts, Pokéballs, Élevage) — pas de Pièges
- [ ] **Craft** : aucune recette de type `trap` dans la liste
