# Pokénclos — Documentation Technique

> Jeu idle Pokémon sans combat, développé entièrement en React/Next.js.
> Ce document couvre l'architecture, les systèmes de jeu, et comment étendre le projet.

---

## Table des matières

1. [Vue d'ensemble](#1-vue-densemble)
2. [Stack technique](#2-stack-technique)
3. [Structure des fichiers](#3-structure-des-fichiers)
4. [Architecture et flux de données](#4-architecture-et-flux-de-données)
5. [Systèmes de jeu](#5-systèmes-de-jeu)
6. [Modèle de données](#6-modèle-de-données)
7. [Persistance (localStorage)](#7-persistance-localstorage)
8. [Patterns clés à connaître](#8-patterns-clés-à-connaître)
9. [Guide d'extension](#9-guide-dextension)
10. [Commandes utiles](#10-commandes-utiles)

---

## 1. Vue d'ensemble

**Pokénclos** est un jeu idle inspiré de Pokémon. Il n'y a pas de combat — le joueur :

1. Pose des **appâts** dans des **biomes** pour faire apparaître des Pokémon
2. **Capture** les Pokémon avec des Pokéballs
3. Les **élève** dans un enclos en gérant faim, soif, bonheur, santé
4. Récolte des **ressources** produites par ses Pokémon au fil du temps
5. **Crafte** des items utiles depuis ces ressources
6. Débloque des **technologies** qui améliorent tous les systèmes
7. Complète des **quêtes** journalières / hebdomadaires / principales et des **succès**

**Pokémon disponibles :** 151 (Génération 1 complète)
**Biomes :** 10 (Forêt, Prairie, Marécage, Rivage, Côte, Pré, Grotte, Montagne, Volcan, Ruines)
**Technologies :** 23 nœuds dans 4 branches (Exploration, Élevage, Capture, Craft)

---

## 2. Stack technique

| Technologie | Rôle | Notes |
|---|---|---|
| **Next.js 16.2.4** | Framework React (App Router) | Version custom — lire `node_modules/next/dist/docs/` avant de toucher au routing |
| **TypeScript strict** | Typage | Tous les fichiers `.ts` / `.tsx`, mode strict activé |
| **CSS custom** | Styles | Variables CSS globales dans `app/globals.css`, inline styles pour le spécifique |
| **Tailwind v4** | Utilitaires CSS | Peu utilisé, pas de `tailwind.config.js` |
| **React Context** | État global | Tout est client-side, pas de SSR pour les données de jeu |
| **Vitest** | Tests unitaires | 106 tests couvrant drops, quêtes, succès |
| **localStorage** | Persistance | Clés préfixées `pk:`, pas de backend |
| **PokéAPI GitHub CDN** | Sprites | `raw.githubusercontent.com/PokeAPI/sprites/...` |

**Polices :** Inter Tight + Fraunces (Google Fonts, import CSS dans `globals.css`)

---

## 3. Structure des fichiers

```
pokenclos/
│
├── app/                          # Pages Next.js (App Router)
│   ├── globals.css               # Tokens CSS + classes utilitaires globales
│   ├── layout.tsx                # Root layout (importe Providers)
│   ├── providers.tsx             # Arbre GameProvider > QuestProvider > AchievementProvider
│   ├── page.tsx                  # Page de connexion + WelcomeBack (/)
│   ├── biomes/
│   │   ├── page.tsx              # Hub des 10 biomes (/biomes)
│   │   └── [slug]/
│   │       ├── page.tsx          # Terrain d'un biome avec spawns (/biomes/forest)
│   │       └── capture/page.tsx  # Écran de capture (/biomes/forest/capture?target=25)
│   ├── elevage/page.tsx          # Gestion de l'enclos (/elevage)
│   ├── craft/page.tsx            # Atelier de craft (/craft)
│   ├── tech/page.tsx             # Arbre de technologies (/tech)
│   ├── journal/page.tsx          # Quêtes + succès (/journal)
│   └── api/cry/[id]/route.ts     # Route API : sert les .ogg depuis cris_pokemon_kanto/
│
├── components/
│   ├── ui.tsx                    # Composants atomiques (PokeSprite, Gauge, BallIcon…)
│   └── shell.tsx                 # Layout commun : header + navigation
│
├── hooks/
│   └── useAuthGuard.ts           # Redirige vers / si pas de dresseur connecté
│
├── lib/
│   ├── data.ts                   # TOUTES les données statiques du jeu (60 ko)
│   ├── game-context.tsx          # État global + ticker + actions (54 ko)
│   ├── eventBus.ts               # Bus d'événements inter-contextes
│   ├── audio.ts                  # Effets sonores (Web Audio API)
│   ├── music.ts                  # Musique d'ambiance (fade in/out, mapping page→piste)
│   ├── quests/
│   │   ├── types.ts              # Types partagés (Quest, Achievement, GameEvent…)
│   │   ├── questEngine.ts        # Fonctions pures : évaluer objectifs, picker quêtes
│   │   ├── quest-context.tsx     # QuestProvider + useQuests()
│   │   └── data/
│   │       ├── dailyQuests.ts    # 19 quêtes journalières
│   │       ├── weeklyQuests.ts   # 8 quêtes hebdomadaires
│   │       └── mainQuests.ts     # 14 quêtes principales en chaîne
│   ├── achievements/
│   │   ├── achievementEngine.ts  # Fonctions pures : évaluer paliers
│   │   ├── achievement-context.tsx # AchievementProvider + useAchievements()
│   │   └── data/achievements.ts  # 42 succès avec paliers bronze/silver/gold/platinum
│   └── __tests__/               # Tests Vitest (drops, questEngine, achievementEngine)
│
├── cris_pokemon_kanto/           # 151 fichiers .ogg (cris des Pokémon)
├── public/music/                 # Musiques d'ambiance .ogg (à déposer ici)
│
├── Claude_design/                # Référence de design (NE PAS MODIFIER)
│   ├── Maquette/V4_07 mai 2026/ # Prompt de référence v4 (design actuel)
│   ├── Maquette/V2_06 mai 2026/ # Maquette JSX de référence (screens.jsx)
│   ├── prompt/                   # Prompts d'implémentation des systèmes
│   └── ressource/                # Documents de référence (biomes, Pokémon, tech)
│
├── README.md                     # Guide de démarrage rapide
├── PROJET.md                     # Ce document
├── CLAUDE.md                     # Instructions pour Claude AI (historique des versions)
└── vitest.config.ts              # Configuration des tests
```

---

## 4. Architecture et flux de données

### Vue globale

```
┌─────────────────────────────────────────────────────┐
│                   app/layout.tsx                    │
│  ┌───────────────────────────────────────────────┐  │
│  │               Providers                       │  │
│  │  ┌─────────────────────────────────────────┐  │  │
│  │  │           GameProvider                  │  │  │
│  │  │  (game-context.tsx)                     │  │  │
│  │  │  • État : trainer, elevage, inventory   │  │  │
│  │  │  • Ticker (setInterval 3s)              │  │  │
│  │  │  • 30+ actions (useCallback)            │  │  │
│  │  │  • localStorage ↔ state                 │  │  │
│  │  │         ↕ eventBus.emit()               │  │  │
│  │  │  ┌────────────────────────────────────┐ │  │  │
│  │  │  │  QuestProvider (quest-context.tsx) │ │  │  │
│  │  │  │  • quêtes daily/weekly/main        │ │  │  │
│  │  │  │  • écoute eventBus.on()            │ │  │  │
│  │  │  │  ┌──────────────────────────────┐  │ │  │  │
│  │  │  │  │ AchievementProvider          │  │ │  │  │
│  │  │  │  │ • 42 succès avec paliers     │  │ │  │  │
│  │  │  │  │ • écoute eventBus.on()       │  │ │  │  │
│  │  │  │  │       {children}             │  │ │  │  │
│  │  │  │  └──────────────────────────────┘  │ │  │  │
│  │  │  └────────────────────────────────────┘ │  │  │
│  │  └─────────────────────────────────────────┘  │  │
│  └───────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

### Flux d'une capture (exemple complet)

```
Joueur clique "Lancer"
        ↓
capture/page.tsx
  → calcule probabilité (captureRate × multiplicateur ball × appât)
  → appelle recordCapture(pokemonId, biomeId, ballId, weather, timestamp)
        ↓
game-context.tsx : recordCapture()
  → addToElevage(pokemonId)        ← ajoute dans l'enclos
  → gainXPImperative(xp)           ← XP selon rareté
  → markSeenEverywhere(pokemonId)  ← Pokédex
  → eventBus.emit({ type: 'pokemon_captured', ... })
        ↓
eventBus distribue à tous les abonnés :
  → quest-context.tsx  → met à jour les objectifs de capture
  → achievement-context.tsx → met à jour les succès de capture
```

---

## 5. Systèmes de jeu

### 5.1 Le Ticker — Cœur du jeu

Le ticker s'exécute toutes les **3 secondes** (`TICK_MS = 3000`). À chaque tick :

```
Pour chaque Pokémon dans l'enclos :
  1. Calcule la décroissance de faim/soif
     • soif : -1 toutes les 30 min
     • faim : -1 toutes les 60 min
     • Multiplicateurs : EL-1 tech (×0.7), mangeoire (×0.75), abreuvoir (×0.7 ou ×0.4)

  2. Calcule le delta de bonheur
     • faim > 70% ET soif > 70%  → +0.005/tick (monte)
     • faim > 40% ET soif > 40%  → 0 (stable)
     • l'un des deux = 0          → -0.02/tick (chute rapide)
     • l'un des deux < 20%       → -0.008/tick
     • sinon                      → -0.003/tick
     • Cushion installé           → delta négatif ÷ 2

  3. Calcule santé
     • Si faim=0 OU soif=0 : santé descend (-1 toutes les 2h)
     • Sinon : santé remonte lentement
     • Pokémon à 0 santé → disparaît (sauf starter)

  4. Vérifie si un drop est prêt (drop.t ≤ 0)
     • Calcule quantité selon bonheur et rareté
     • Ajoute la ressource à l'inventaire
     • Lance les drops secondaires aléatoires
     • Crée un toast de notification

  5. Vérifie les œufs (hatchAt ≤ Date.now())
     • Éclore → nouvelle ElevageEntry avec bonheur 80%
     • Enclos plein → l'œuf reste en attente
```

### 5.2 Système de drops

Chaque Pokémon produit une ressource principale (définie dans POKEDEX.dropResource).

**Quantité** (selon bonheur) :
| Bonheur | Multiplicateur |
|---------|---------------|
| ≥ 80%   | ×1.5          |
| ≥ 50%   | ×1.0          |
| ≥ 20%   | ×0.6          |
| < 20%   | ×0.2          |

**Délai** (selon bonheur) :
| Bonheur | Délai de base |
|---------|--------------|
| 100%    | ×1.0 (normal)|
| ≥ 50%   | ×1.5         |
| > 0%    | ×2.5         |
| 0%      | ×3.0         |

**Drops secondaires** : En plus du drop principal, certains Pokémon ont une chance de dropper une ressource bonus (ex: nut si drop=leaf, peche si drop=nectar). Maximum 3 drops secondaires par tick.

### 5.3 Système de reproduction

Conditions pour reproduire deux Pokémon :
- Tech **EL-2** débloquée
- Même espèce
- Genres opposés (M + F), les légendaires sont stériles (N)
- Bonheur ≥ 50% pour les deux
- Santé > 0 pour les deux
- Pas en cooldown de reproduction (2h par défaut, 1h36 avec Nid douillet)

L'œuf créé a un ID d'espèce fixé immédiatement. Si **EL-4** est actif, 5% de chance de forme rare (shiny) déterminée à la création.

Durée d'incubation : 2h (ou 1h avec **EL-3**).

### 5.4 Système de capture

La formule de capture est basée sur le `captureRate` du Pokémon (1–255) :

```
probabilité = captureRate/255 × multiplicateur_ball × multiplicateur_appât × modificateur_nuit
```

Après **5 échecs**, le Pokémon fuit (redirect `?fled=ID`). Le paramètre **CA-4** porte ce seuil à 7.

La confiance d'un biome (**biomeTrust**) :
- Descend de 5 points à chaque capture ratée
- Monte de 5 points à chaque capture réussie
- Récupère +1 passivement toutes les 10 min
- Influence les probabilités de rareté des spawns (plus haute → plus de rares)

### 5.5 Système de technologies

**23 nœuds** répartis en 4 branches. Chaque nœud a un coût en **Points de Technologie (TP)**.

Sources de TP :
| Source | Gain |
|--------|------|
| Niveaux dresseur | +1 TP par niveau |
| Biomes complétés | +1 TP par biome (tous les Pokémon vus), max 10 |
| Jalons Pokédex | +1 TP à 50, 100, 151 capturés |
| Légendaires capturés | +1 TP par légendaire, max 5 |

**État de chaque nœud** : `'lock'` → `'avail'` → `'on'`

Coût total de l'arbre complet : 32 TP.

### 5.6 Système de quêtes et succès

**Quêtes journalières** : 3 tirées aléatoirement parmi 19 (reset à minuit)
**Quêtes hebdomadaires** : 2 tirées parmi 8 (reset le lundi)
**Quêtes principales** : 14 en chaîne, débloquées l'une après l'autre

**Succès** : 42 succès permanents avec 4 paliers (bronze → silver → gold → platinum)

Le système est déclaratif : les objectifs sont des données (`ObjectiveType`) évaluées par `questEngine.ts` en fonction des événements du bus.

---

## 6. Modèle de données

### ElevageEntry (Pokémon dans l'enclos)

```typescript
{
  id: number;           // Pokédex ID (ex: 25 = Pikachu)
  nick: string;         // Nom affiché
  faim: number;         // 0–1 (1 = plein)
  soif: number;         // 0–1
  bonheur: number;      // 0–1 (influence drops)
  sante: number;        // 0–1 (mort à 0, sauf starter)
  capturedAt?: number;  // Timestamp unique (clé d'identification)
  gender?: 'M'|'F'|'N'; // N = stérile (légendaires)
  isStarter?: boolean;  // Immortel, invendable
  rareForm?: boolean;   // Forme rare/shiny (5% à l'éclosion avec EL-4)
  drop: { t: number; resourceId: string; ... };  // t = secondes avant prochain drop
}
```

### Egg (Œuf en attente)

```typescript
{
  id: string;                  // Identifiant unique
  speciesId: number;           // Espèce qui éclotra
  parentIds: [number, number]; // capturedAt des deux parents
  hatchAt: number;             // Timestamp d'éclosion
  rareForm: boolean;           // Pré-déterminé à la création
}
```

### TechNode (Nœud de technologie)

```typescript
{
  id: TechId;           // 'EX-1' à 'CR-6'
  branch: TechBranch;   // 'exploration'|'elevage'|'capture'|'craft'
  tier: 1|2|3;          // Palier dans l'arbre
  cost: number;         // Points de tech requis
  requires: TechId[];   // Prérequis (tous doivent être 'on')
  x: number; y: number; // Position % sur le canvas SVG
}
```

### GameEvent (Bus d'événements)

```typescript
// Union discriminée — tous les événements possibles dans le jeu
| { type: 'pokemon_captured'; pokemonId; biomeId; ballId; weather; timestamp }
| { type: 'egg_hatched'; pokemonId; timestamp }
| { type: 'pokemon_fed'; pokemonId; count }
| { type: 'resource_harvested'; resourceId; amount }
| { type: 'item_crafted'; recipeId; category; outputQty }
| { type: 'tech_unlocked'; nodeId }
| { type: 'player_leveled_up'; level }
| { type: 'pokemon_sold'; pokemonId }
| { type: 'login'; streak }
| { type: 'game_reset' }
```

---

## 7. Persistance (localStorage)

Toutes les données de jeu sont stockées en localStorage avec le préfixe `pk:`.

| Clé | Contenu | Sauvegarde |
|-----|---------|-----------|
| `pk:trainer` | `{ name, starter, xp, level }` | À chaque changement |
| `pk:elevage` | `ElevageEntry[]` | Debounce 5s (ticker toutes les 3s) |
| `pk:inventory` | `{ balls, resources }` | Debounce 5s |
| `pk:eggs` | `Egg[]` | Immédiat |
| `pk:techState` | `Record<TechId, 'lock'|'avail'|'on'>` | Immédiat |
| `pk:dexFound` | `Record<biomeId, pokemonId[]>` | Immédiat |
| `pk:biomeTrust` | `Record<biomeId, 0–100>` | Immédiat |
| `pk:soldIds` | `number[]` (Pokédex permanent) | Immédiat |
| `pk:penExtensions` | `0–5` | Immédiat |
| `pk:capturedLegendaries` | `number[]` | Immédiat |
| `pk:quests.v1` | Progression des quêtes | Via QuestProvider |
| `pk:achievements.v1` | Progression des succès | Via AchievementProvider |

**Sauvegarde d'urgence** : un listener `beforeunload` force la sauvegarde immédiate de l'élevage et de l'inventaire à la fermeture de l'onglet.

**Réinitialisation** : `resetGame()` efface toutes les clés `pk:*` et recharge la page. `login()` efface aussi toutes les clés avant de créer le nouveau dresseur.

---

## 8. Patterns clés à connaître

### Pattern 1 : State + Ref (anti stale-closure)

**Problème** : Dans un `useCallback([])`, React capture les valeurs du state au montage. Si le state change après, la fonction voit l'ancienne valeur ("stale closure").

**Solution** utilisée dans ce projet :

```typescript
// State normal (déclenche les re-renders)
const [elevage, setElevage] = useState<ElevageEntry[]>([]);

// Ref jumeau (toujours la valeur actuelle, pas de re-render)
const elevageRef = useRef(elevage);
useEffect(() => { elevageRef.current = elevage; }, [elevage]);

// Dans un callback stable : lire le ref, pas le state
const sellPokemon = useCallback((capturedAt: number) => {
  const entry = elevageRef.current.find(e => e.capturedAt === capturedAt);
  // ✅ Toujours à jour, même si elevage a changé depuis le montage
}, []);
```

### Pattern 2 : useCallback([]) pour des références stables

Toutes les actions exposées par `useGame()` sont wrappées dans `useCallback` avec `[]`. Cela garantit que la **référence** de la fonction ne change jamais → les composants qui reçoivent ces fonctions en props ne re-rendent pas inutilement.

```typescript
const feedOne = useCallback((idx: number) => {
  // Lit inventoryRef (pas inventory) pour avoir la valeur courante
  const oranQty = inventoryRef.current.resources.find(r => r.id === 'oran')?.qty ?? 0;
  if (oranQty <= 0) return;
  addRes('oran', -1);
  setElevage(prev => prev.map((e, i) => i === idx ? { ...e, faim: Math.min(1, e.faim + 0.4) } : e));
}, [addRes]);
```

### Pattern 3 : EventBus inter-contextes

Pour notifier QuestProvider et AchievementProvider depuis GameProvider sans créer de dépendances circulaires :

```typescript
// Dans game-context.tsx — émettre un événement
eventBus.emit({ type: 'pokemon_captured', pokemonId: 25, biomeId: 'prairie', ... });

// Dans quest-context.tsx — s'abonner
useEffect(() => {
  const unsub = eventBus.on(event => {
    if (event.type === 'pokemon_captured') {
      // mettre à jour les objectifs de capture
    }
  });
  return () => unsub(); // IMPORTANT : cleanup pour éviter les memory leaks
}, []);
```

### Pattern 4 : Sauvegarde debounce

L'élevage et l'inventaire changent à chaque tick (3s). Les sauvegarder immédiatement serait trop fréquent :

```typescript
const saveTimer = useRef<ReturnType<typeof setTimeout>>();
useEffect(() => {
  clearTimeout(saveTimer.current);
  saveTimer.current = setTimeout(() => {
    localStorage.setItem('pk:elevage', JSON.stringify(elevage));
  }, 5000); // sauvegarde 5s après le dernier changement
  return () => clearTimeout(saveTimer.current);
}, [elevage]);
```

---

## 9. Guide d'extension

### Ajouter un Pokémon (Gen 2+)

1. Dans `lib/data.ts`, ajouter dans `POKEDEX` :
```typescript
{
  id: 152,
  name: 'Germignon',
  types: ['grass'],
  habitat: 'grassland',
  captureRate: 45, capture: 45,
  rarity: 'uncommon',
  biomeId: 'forest',
  dropResource: 'leaf',
},
```
2. Dans `BIOMES`, ajouter `152` au tableau `dex` du biome `'forest'`.
3. C'est tout — le sprite, le genre, et les drops sont automatiques.

### Ajouter une ressource

1. Dans `INITIAL_RESOURCES` de `lib/data.ts` :
```typescript
{ id: 'crystal', label: 'Cristal', icon: '💎', qty: 0, category: 'rare', description: 'Cristal rare.' },
```
2. Ajouter l'ID dans `ResourceId` dans `lib/quests/types.ts`.

### Ajouter une recette

Dans `RECIPES` de `lib/data.ts` :
```typescript
{
  id: 'crystal_ball',
  label: 'Pokéball Cristal',
  category: 'ball',
  unlockedBy: 'CR-4',  // null si disponible dès le début
  ingredients: [{ id: 'crystal', qty: 3 }, { id: 'stone', qty: 2 }],
  output: { id: 'superball', qty: 1 },
  effect: 'Fabrique une Super Ball',
},
```

### Ajouter un nœud tech

1. Dans `TECH_NODES` de `lib/data.ts` :
```typescript
{
  id: 'EL-8' as TechId,  // ajouter aussi à l'union TechId
  branch: 'elevage',
  tier: 3,
  cost: 3,
  label: 'Mega Ranch',
  description: 'Augmente la capacité de l\'enclos de 6 places.',
  requires: ['EL-7'],
  x: 80, y: 80,
},
```
2. Implémenter l'effet dans `game-context.tsx` (dans le ticker ou dans une action).

### Ajouter une quête journalière

Dans `lib/quests/data/dailyQuests.ts` :
```typescript
{
  id: 'daily_catch_water',
  kind: 'daily',
  title: 'Pêcheur du jour',
  description: 'Capturez 2 Pokémon de type Eau.',
  objectives: [obj('q1', 'capture_type', { type: 'water', count: 2 }, 0, 2)],
  reward: { xp: 60, items: { water: 5 } },
  status: 'active',
},
```

### Ajouter un succès

Dans `lib/achievements/data/achievements.ts` :
```typescript
{
  id: 'ach_water_master',
  category: 'capture',
  title: 'Maître de l\'Eau',
  description: 'Capturez des Pokémon de type Eau.',
  objective: obj('obj', 'capture_type', { type: 'water' }, 0, 50),
  paliers: [
    palier('bronze',   5, { xp: 50 }),
    palier('silver',  20, { xp: 150 }),
    palier('gold',    50, { xp: 400 }),
    palier('platinum',100, { xp: 1000 }),
  ],
},
```

### Ajouter une page

1. Créer `app/ma-page/page.tsx` avec `'use client'` en haut
2. Appeler `useAuthGuard()` au début du composant
3. Wrapper le JSX dans `<Shell>`
4. Ajouter l'entrée dans `NAV` dans `components/shell.tsx`

---

## 10. Commandes utiles

```bash
npm run dev          # Serveur de développement (http://localhost:3000)
npm run build        # Build de production — DOIT passer 0 erreur TypeScript
npm run test:run     # Lance les 106 tests Vitest (obligatoire avant de commit)
npm run test         # Mode watch (relance à chaque modification)
npm run test:coverage # Couverture de tests
npm run lint         # ESLint
```

**Règle d'or** : `npm run build` et `npm run test:run` doivent passer sans erreur avant toute livraison.

---

## Annexe — Ressources de design

| Fichier | Contenu |
|---------|---------|
| `Claude_design/Maquette/V4/prompt-claude-code-v4.md` | Prompt de référence design V4 (42 items) |
| `Claude_design/Maquette/V2/screens.jsx` | Maquette JSX de référence |
| `Claude_design/ressource/contexte_jeu_complet.md` | Contexte complet du jeu |
| `Claude_design/ressource/tech_nodes_reference.md` | Référence des 23 nœuds tech |
| `Claude_design/ressource/biomes_et_pokemon.md` | Distribution des Pokémon par biome |
| `Claude_design/Idée future/idee evolution.txt` | Idées pour les prochaines versions |
| `CLAUDE.md` | Historique complet des versions (V5 → V33) |
