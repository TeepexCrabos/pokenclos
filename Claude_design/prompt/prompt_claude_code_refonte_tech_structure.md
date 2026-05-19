# Prompt Claude Code — Structure de l'arbre tech v2 (refonte complète, structure seulement)

## Contexte

Pokénclos est un jeu idle Pokémon sans combat (Next.js 16 App Router, TypeScript strict). L'arbre de technologies actuel est défini dans `lib/data.ts` (constante `TECH_NODES`), avec 22 nœuds. Le système de progression de points est dans `lib/game-context.tsx`. L'affichage est dans `app/tech/page.tsx` (graphe SVG).

**Ce prompt fait UNIQUEMENT la structure** : IDs, coûts, prérequis, labels, descriptions, positions, sources de points. **Les effets ne sont PAS implémentés ici** — ce sera l'objet d'un second prompt.

⚠️ **Important** : ce prompt fait une refonte. Lis d'abord `lib/data.ts` et `lib/game-context.tsx` pour comprendre l'état actuel avant toute modification.

## État actuel (extrait du fichier `tech_nodes_reference.md` fourni)

Le code actuel a **22 nœuds**, dont :
- 5 effets actifs (EX-1, EX-4, CA-1, CA-3, EL-5, EL-7) + 4 verrous de recettes
- 12 nœuds avec effets décrits mais non implémentés
- Coûts variables (1 à 4 TP), total arbre = 55 TP

Plusieurs nœuds ont des effets obsolètes ou non codés (EX-2 "Piège ×2", CA-5 "Prévision météo", etc.). EL-6 (Santé auto) n'est pas non plus codé.

## Objectifs de ce prompt (structure seulement)

1. Passer à **23 nœuds** (ajout de EX-6 et CR-6, suppression de EL-6 remplacé par EL-3 v2 mais ID conservé)
2. Renommer/redéfinir certains nœuds (EX-2, EX-3, EX-5, CA-4, CA-5, CR-2, EL-3, EL-4)
3. Ajuster les coûts vers le système **1/1/2** (Tier 1 : 1 pt, Tier 2 : 1 pt, Tier 3 : 2 pts)
4. Ajuster les prérequis selon la nouvelle hiérarchie
5. Implémenter les **nouvelles sources de points** : biomes complétés, paliers Pokédex, légendaires capturés
6. Ajouter le **bonus XP** de complétion de biome (+200 XP)
7. Mettre à jour l'UI `app/tech/page.tsx` pour afficher les points par source
8. **Migration** des sauvegardes : préserver `unlockedTechs` mais les effets seront refaits dans le prompt 2

**Ne PAS implémenter les effets dans ce prompt.** Garder les implémentations existantes pour les techs déjà codées (EX-1, EX-4, CA-1, CA-3, EL-5, EL-7, CR-1, CR-3, CR-5, CA-2). Ne pas toucher aux verrous de recettes (`unlockedBy`).

## Fichiers à modifier

- `lib/data.ts` — TECH_NODES (constante principale), nouvelles constantes pour les sources de points
- `lib/game-context.tsx` — calcul des points (gain + dépense), bonus XP de complétion de biome, suivi des légendaires capturés et biomes complétés
- `app/tech/page.tsx` — affichage des points par source, vérifier que les positions des nœuds existent toujours dans le SVG
- ⚠️ Ne pas toucher aux autres fichiers (capture, drop, élevage, craft) — ce sera le prompt 2

## Tâche 1 — Nouvelle structure TECH_NODES (23 nœuds)

Remplacer `TECH_NODES` par cette structure complète :

```typescript
export type TechId =
  | 'EX-1' | 'EX-2' | 'EX-3' | 'EX-4' | 'EX-5' | 'EX-6'
  | 'EL-1' | 'EL-2' | 'EL-3' | 'EL-4' | 'EL-5' | 'EL-7'
  | 'CA-1' | 'CA-2' | 'CA-3' | 'CA-4' | 'CA-5'
  | 'CR-1' | 'CR-2' | 'CR-3' | 'CR-4' | 'CR-5' | 'CR-6';

export type TechBranch = 'exploration' | 'elevage' | 'capture' | 'craft';

export interface TechNode {
  id: TechId;
  label: string;
  description: string;
  branch: TechBranch;
  tier: 1 | 2 | 3;
  cost: number;
  requires: TechId[];
  position?: { x: number; y: number };  // pour le graphe SVG (à conserver ou ajuster)
}

export const TECH_NODES: TechNode[] = [
  // === EXPLORATION (bleu) ===
  {
    id: 'EX-1',
    label: 'Clairière Sauvage',
    description: 'Débloque le biome Clairière Sauvage',
    branch: 'exploration',
    tier: 1,
    cost: 1,
    requires: [],
  },
  {
    id: 'EX-2',
    label: 'Vision Aiguisée',
    description: 'Les noms des Pokémon spawnés sont visibles sans survol',
    branch: 'exploration',
    tier: 1,
    cost: 1,
    requires: [],
  },
  {
    id: 'EX-3',
    label: 'Pisteur Aguerri',
    description: '+1 Pokémon spawné par biome (3-5 → 4-6)',
    branch: 'exploration',
    tier: 2,
    cost: 1,
    requires: ['EX-1'],
  },
  {
    id: 'EX-4',
    label: 'Caverne de Mica',
    description: 'Débloque le biome Caverne de Mica',
    branch: 'exploration',
    tier: 2,
    cost: 1,
    requires: ['EX-2', 'EX-3'],
  },
  {
    id: 'EX-5',
    label: 'Confiance Lente',
    description: 'Réduit de 50% la décroissance de confiance de biome',
    branch: 'exploration',
    tier: 3,
    cost: 2,
    requires: ['EX-3'],
  },
  {
    id: 'EX-6',
    label: 'Sentier Express',
    description: 'Les biomes mémorisent leur appât actif au changement de page',
    branch: 'exploration',
    tier: 3,
    cost: 2,
    requires: ['EX-4'],
  },

  // === ÉLEVAGE (vert) ===
  {
    id: 'EL-1',
    label: 'Confort Basique',
    description: 'Réduit de 30% la décroissance de faim et soif',
    branch: 'elevage',
    tier: 1,
    cost: 1,
    requires: [],
  },
  {
    id: 'EL-2',
    label: 'Couvée',
    description: 'Débloque la reproduction entre Pokémon compatibles',
    branch: 'elevage',
    tier: 2,
    cost: 1,
    requires: ['EL-1'],
  },
  {
    id: 'EL-3',
    label: 'Incubation Optimisée',
    description: 'Temps d\'éclosion des œufs : 2h → 1h (-50%)',
    branch: 'elevage',
    tier: 3,
    cost: 2,
    requires: ['EL-2'],
  },
  {
    id: 'EL-4',
    label: 'Génétique Rare',
    description: '5% chance qu\'un œuf produise une forme rare (drops ×1.5)',
    branch: 'elevage',
    tier: 3,
    cost: 2,
    requires: ['EL-2'],
  },
  {
    id: 'EL-5',
    label: 'Récolte Heureuse',
    description: '+1 ressource bonus par drop si bonheur ≥ 80%',
    branch: 'elevage',
    tier: 3,
    cost: 2,
    requires: ['EL-1', 'EX-1'],
  },
  {
    id: 'EL-7',
    label: 'Enclos Spacieux',
    description: 'Réduit de 30% le coût en ressources des extensions d\'enclos',
    branch: 'elevage',
    tier: 2,
    cost: 1,
    requires: ['EL-1'],
  },

  // === CAPTURE (terracotta) ===
  {
    id: 'CA-1',
    label: 'Précision Globale',
    description: '+10% taux de capture global, débloque Hyper Ball et Nuit Ball',
    branch: 'capture',
    tier: 1,
    cost: 1,
    requires: [],
  },
  {
    id: 'CA-2',
    label: 'Maître Horloger',
    description: 'Débloque la recette Chrono Ball',
    branch: 'capture',
    tier: 2,
    cost: 1,
    requires: ['CA-1'],
  },
  {
    id: 'CA-3',
    label: 'Œil Nocturne',
    description: '+20% taux de capture entre 20h et 6h',
    branch: 'capture',
    tier: 2,
    cost: 1,
    requires: ['CA-1'],
  },
  {
    id: 'CA-4',
    label: 'Patience Stratégique',
    description: 'Les Pokémon ne s\'enfuient qu\'après 7 échecs au lieu de 5',
    branch: 'capture',
    tier: 3,
    cost: 2,
    requires: ['CA-2'],
  },
  {
    id: 'CA-5',
    label: 'Chasseur Légendaire',
    description: 'Les Pokémon légendaires sont visibles avec un sprite animé (pulse doré)',
    branch: 'capture',
    tier: 3,
    cost: 2,
    requires: ['CA-1', 'CA-3', 'EX-4'],
  },

  // === CRAFT (ambre) ===
  {
    id: 'CR-1',
    label: 'Apprenti Artisan',
    description: 'Débloque Appât Nocturne, Appât Doux, Flore Ball',
    branch: 'craft',
    tier: 1,
    cost: 1,
    requires: [],
  },
  {
    id: 'CR-2',
    label: 'Optimisation Matérielle',
    description: '-1 ingrédient mineur par craft (le plus rare est préservé)',
    branch: 'craft',
    tier: 1,
    cost: 1,
    requires: [],
  },
  {
    id: 'CR-3',
    label: 'Maître Nicheur',
    description: 'Débloque la recette Nid douillet',
    branch: 'craft',
    tier: 2,
    cost: 1,
    requires: ['CR-1'],
  },
  {
    id: 'CR-4',
    label: 'Distillation',
    description: 'Transforme 1× seawater en 5× water (recette dédiée)',
    branch: 'craft',
    tier: 2,
    cost: 1,
    requires: ['CR-2'],
  },
  {
    id: 'CR-5',
    label: 'Alchimie Spectrale',
    description: 'Débloque la recette Lampe à spectre',
    branch: 'craft',
    tier: 3,
    cost: 2,
    requires: ['CR-3', 'CR-1'],
  },
  {
    id: 'CR-6',
    label: 'Production en Série',
    description: 'Tous les crafts produisent +1 unité',
    branch: 'craft',
    tier: 3,
    cost: 2,
    requires: ['CR-2', 'CR-4', 'EL-5'],
  },
];
```

### Total : 23 nœuds, coût total 33 TP

| Branche | Nœuds | Coût |
|---------|-------|------|
| Exploration | 6 | 8 |
| Élevage | 6 | 8 |
| Capture | 5 | 7 |
| Craft | 6 | 8 |
| **TOTAL** | **23** | **31 + EL-7 (1) + EX-6 (2) + CR-6 (2) - EL-6 supprimé** = **33** |

⚠️ Vérifier le total avec un script de cohérence après modification.

## Tâche 2 — Migration des sauvegardes

Les joueurs existants ont peut-être déjà débloqué des techs avec les anciens IDs. La migration doit être **transparente** :

```typescript
function migrateUnlockedTechs(saved: string[]): TechId[] {
  const validIds = new Set<TechId>(TECH_NODES.map(n => n.id));
  const migrated: TechId[] = [];

  for (const id of saved) {
    // Mapping spécial pour les IDs renommés
    if (id === 'EL-6') {
      // EL-6 (Santé auto) est supprimé, remplacé par EL-3 v2 (Incubation -50%)
      // Si le joueur avait EL-6, on lui donne EL-3 en compensation
      if (!migrated.includes('EL-3' as TechId)) {
        migrated.push('EL-3' as TechId);
      }
      continue;
    }
    // Tous les autres IDs sont préservés (mêmes IDs, effets différents)
    if (validIds.has(id as TechId)) {
      migrated.push(id as TechId);
    }
  }

  return migrated;
}
```

À appeler une fois au chargement du jeu, après lecture du localStorage `pk:unlockedTechs` (ou clé équivalente).

## Tâche 3 — Nouvelles sources de points

Ajouter le calcul des points selon **4 sources** :

```typescript
export const LEGENDARY_IDS: number[] = [144, 145, 146, 150, 151];

export interface TechPointsSources {
  fromLevels: number;
  fromBiomesCompleted: number;
  fromPokedexMilestones: number;
  fromLegendaries: number;
  total: number;
}

export function calculateTechPoints(args: {
  trainerLevel: number;
  biomesCompleted: Set<BiomeId>;
  dexCount: number;
  capturedLegendaries: Set<number>;
}): TechPointsSources {
  const fromLevels = args.trainerLevel;
  const fromBiomesCompleted = Math.min(10, args.biomesCompleted.size);

  let fromPokedexMilestones = 0;
  if (args.dexCount >= 50) fromPokedexMilestones++;
  if (args.dexCount >= 100) fromPokedexMilestones++;
  if (args.dexCount >= 151) fromPokedexMilestones++;

  const fromLegendaries = Math.min(
    5,
    Array.from(args.capturedLegendaries).filter(id => LEGENDARY_IDS.includes(id)).length
  );

  return {
    fromLevels,
    fromBiomesCompleted,
    fromPokedexMilestones,
    fromLegendaries,
    total: fromLevels + fromBiomesCompleted + fromPokedexMilestones + fromLegendaries,
  };
}
```

### Détection des biomes complétés

```typescript
export function getBiomesCompleted(
  pokedex: PokedexEntry[],
  capturedSpecies: Set<number>
): Set<BiomeId> {
  const completed = new Set<BiomeId>();
  const biomePokemon: Record<BiomeId, number[]> = {};

  // Grouper par biome
  for (const p of pokedex) {
    if (!biomePokemon[p.biome]) biomePokemon[p.biome] = [];
    biomePokemon[p.biome].push(p.id);
  }

  // Vérifier complétion
  for (const [biome, ids] of Object.entries(biomePokemon)) {
    if (ids.every(id => capturedSpecies.has(id))) {
      completed.add(biome as BiomeId);
    }
  }

  return completed;
}
```

⚠️ Adapter selon la vraie structure de POKEDEX (champ `biome` présent ou non, comment lister les Pokémon par biome). Si POKEDEX ne contient pas `biome`, dériver depuis BIOMES.

### Tracking de la complétion de biome (pour le bonus XP)

```typescript
// État persistant
biomesCompletedKnown: Set<BiomeId>;  // Set des biomes déjà complétés (pour éviter de re-déclencher le bonus)

// À chaque capture réussie
function checkBiomeCompletionBonus(state: GameState, biomeId: BiomeId) {
  const newCompleted = getBiomesCompleted(POKEDEX, state.capturedSpecies);
  if (newCompleted.has(biomeId) && !state.biomesCompletedKnown.has(biomeId)) {
    state.biomesCompletedKnown.add(biomeId);
    state.trainer.xp += 200;
    pushToast(`Biome ${biomeName} complété ! +200 XP`, { type: 'success' });
  }
}
```

Persistance : `pk:biomesCompletedKnown` (Set sérialisé en array JSON).

### Tracking des légendaires capturés

```typescript
capturedLegendaries: Set<number>;  // Set des IDs légendaires déjà capturés
```

À chaque capture réussie d'un Pokémon avec ID ∈ LEGENDARY_IDS, l'ajouter au Set.

Persistance : `pk:capturedLegendaries` (Set sérialisé en array JSON).

### Points dépensés vs disponibles

```typescript
const sources = calculateTechPoints({ trainerLevel, biomesCompleted, dexCount, capturedLegendaries });
const totalAvailable = sources.total;
const spent = Array.from(unlockedTechs).reduce((sum, id) => {
  const node = TECH_NODES.find(n => n.id === id);
  return sum + (node?.cost ?? 0);
}, 0);
const remainingPoints = totalAvailable - spent;
```

⚠️ **Si `remainingPoints < 0`** (le joueur avait débloqué plus que ce qu'il pourrait maintenant car les coûts ont baissé) : c'est OK, on n'enlève pas les techs. On clamp `remainingPoints = 0` pour l'affichage.

## Tâche 4 — UI app/tech/page.tsx

### Affichage des sources de points en en-tête

Au-dessus du graphe SVG :

```tsx
<div className="tech-points-header">
  <div className="points-total">
    ✦ {remainingPoints} / {totalAvailable} points disponibles
  </div>
  <div className="points-breakdown">
    <span>Niveaux : {sources.fromLevels}</span>
    <span>Biomes : {sources.fromBiomesCompleted}/10</span>
    <span>Pokédex : {sources.fromPokedexMilestones}/3</span>
    <span>Légendaires : {sources.fromLegendaries}/5</span>
  </div>
</div>
```

### Tooltip de chaque nœud

Au survol/clic d'un nœud, afficher :
- Label
- Description
- Branche + Tier
- Coût (avec icône ✦)
- Liste des prérequis avec leur statut (✓ acquis / ✗ manquant)
- Bouton "Débloquer" si tous les prérequis sont acquis ET points suffisants

### Positions SVG

Conserver les positions existantes pour les 21 nœuds déjà présents. Pour les **2 nouveaux** :
- **EX-6** : placer dans le quadrant Exploration, en bas (Tier 3). Suggérer `{ x: 220, y: 220 }` ou adapter au layout actuel.
- **CR-6** : placer dans le quadrant Craft, en bas. Suggérer `{ x: 580, y: 580 }`.
- **EL-7** existe déjà — conserver sa position.

⚠️ Si les positions sont calculées dynamiquement ou si EL-6 a une position qu'on doit recycler pour EX-6/CR-6, adapter.

## Tâche 5 — Vérification de cohérence

Créer un script de vérification (peut être un test ou un fichier temporaire) :

1. **Comptage** : exactement 23 nœuds dans TECH_NODES
2. **IDs uniques** : aucun doublon
3. **Branches** : Exploration 6, Élevage 6, Capture 5, Craft 6
4. **Coût total** : exactement 33 TP (somme des `cost`)
5. **Prérequis valides** : chaque ID dans `requires` existe dans TECH_NODES
6. **Pas de cycle** : graphe DAG strict
7. **Tier cohérent** : un nœud Tier 1 n'a aucun prérequis, Tier 2 a 1+ prérequis (même branche), Tier 3 a 2+ prérequis

Script type :
```typescript
function validateTechNodes() {
  const ids = new Set<string>();
  let totalCost = 0;
  const counts: Record<TechBranch, number> = { exploration: 0, elevage: 0, capture: 0, craft: 0 };

  for (const node of TECH_NODES) {
    if (ids.has(node.id)) throw new Error(`Duplicate ID: ${node.id}`);
    ids.add(node.id);
    totalCost += node.cost;
    counts[node.branch]++;

    for (const req of node.requires) {
      if (!TECH_NODES.some(n => n.id === req)) {
        throw new Error(`Invalid requires for ${node.id}: ${req}`);
      }
    }

    if (node.tier === 1 && node.requires.length > 0) {
      throw new Error(`Tier 1 ${node.id} should have no requires`);
    }
    if (node.tier === 3 && node.requires.length < 1) {
      throw new Error(`Tier 3 ${node.id} should have requires`);
    }
  }

  if (TECH_NODES.length !== 23) throw new Error(`Expected 23 nodes, got ${TECH_NODES.length}`);
  if (totalCost !== 33) throw new Error(`Expected total cost 33, got ${totalCost}`);
  if (counts.exploration !== 6) throw new Error(`Expected 6 exploration, got ${counts.exploration}`);
  if (counts.elevage !== 6) throw new Error(`Expected 6 elevage, got ${counts.elevage}`);
  if (counts.capture !== 5) throw new Error(`Expected 5 capture, got ${counts.capture}`);
  if (counts.craft !== 6) throw new Error(`Expected 6 craft, got ${counts.craft}`);

  console.log('✅ TECH_NODES validation passed');
}
```

## Tâche 6 — Préservation des effets existants

**Ne pas toucher** aux effets actuellement codés. La logique de :
- EX-1, EX-4 (déverrouillage biome) reste identique
- CA-1, CA-3 (bonus capture) reste identique
- EL-5 (drop bonus) reste identique
- EL-7 (extension -30%) reste identique
- CA-2 verrou Chrono Ball reste identique
- CR-1, CR-3, CR-5 verrous recettes restent identiques

Seuls les **descriptions/labels** changent pour les nœuds dont l'effet a été redéfini (EX-2, EX-3, EX-5, EL-3, EL-4, CA-4, CA-5, CR-2). Leurs effets seront implémentés dans le **prompt 2**.

## Critères de validation

1. **`npm run build`** — 0 erreur TypeScript strict
2. **Script de validation** ci-dessus passe
3. **Test runtime** :
   - Lancer `npm run dev`, ouvrir `/tech`
   - Vérifier que 23 nœuds s'affichent (EL-6 disparu, EX-6 et CR-6 nouveaux)
   - Vérifier que l'en-tête affiche les 4 sources de points correctement
   - Avec un joueur de test (niv 5, 1 biome complet, 25/151, 0 légendaire) : 6 points disponibles
   - Cliquer sur EX-1 (1 pt, sans prérequis) : déblocage réussi, points décrémentés
   - Cliquer sur EX-5 (2 pts, requires EX-3) : devrait être désactivé
4. **Test migration** :
   - Forcer un état localStorage avec `unlockedTechs: ['EX-1', 'EL-6', 'CA-1']`
   - Recharger : le state doit montrer `['EX-1', 'EL-3', 'CA-1']` (EL-6 → EL-3)
5. **Test bonus XP biome complet** :
   - Forcer un joueur à avoir capturé tous les Pokémon de Forêt sauf 1
   - Capturer le dernier : vérifier +200 XP + toast + biomes_completed_known mis à jour
6. **Test légendaires** :
   - Capturer un Pokémon avec ID 144 (mode dev)
   - Vérifier que `capturedLegendaries` contient 144 et que les points augmentent de 1

## Contraintes importantes

- **Pas d'effets implémentés** : ce prompt fait UNIQUEMENT la structure + UI + sources de points. Les 12 effets manquants (EX-2, EX-3, EX-5, EL-1, EL-2, EL-3, EL-4, CA-4, CA-5, CR-2, CR-4, CR-6) seront implémentés dans le prompt 2.
- **Préservation des effets actifs** : les 5 effets et 4 verrous de recettes déjà en place ne doivent pas être cassés.
- **Migration douce** : un joueur existant doit pouvoir relancer son jeu sans crash, avec ses techs débloquées préservées (et EL-6 → EL-3 si applicable).
- **Typage strict** : aucun `any`, aucun `@ts-ignore`.
- **Pas de modification de** : fichiers liés à la capture, drops, élevage gameplay, craft (ils seront touchés dans le prompt 2 pour les effets).

## Livrables attendus

1. Liste des fichiers modifiés avec diffs résumés
2. Confirmation que `npm run build` passe
3. Résultats du script de validation (23 nœuds, 33 TP total, branches OK)
4. Captures runtime : page /tech avec sources de points, déblocage d'une tech, migration testée
5. Liste explicite des **effets non implémentés** à reprendre dans le prompt 2 (rappel pour suite)
6. Toute incohérence ou question rencontrée
