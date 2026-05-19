# Prompt Claude Code — Refonte du système de capture (v2)

## Contexte

Pokénclos est un jeu idle Pokémon sans combat (Next.js 16 App Router, TypeScript strict). Le système de capture est défini dans `lib/data.ts` (POKEDEX, BIOMES, BALL_MULTIPLIERS, BAIT_CAPTURE_MULT) et la logique de lancer dans `app/biomes/[slug]/capture/page.tsx`.

**Prérequis** : les refontes biomes, drops et recettes doivent être appliquées **avant** ce prompt.

## Objectifs

1. Valider/corriger les **captureRate** des 151 Pokémon selon les valeurs Gen 1 canoniques
2. Implémenter le **système anti-spam** : disparition après 5 échecs consécutifs
3. Implémenter les **4 profils de spawn par biome** (discovery / exploration / depth / sanctuary)
4. Ajouter le **spawnWeight** pour ajuster la rareté effective des légendaires
5. Activer la **modulation des spawns par la confiance de biome**
6. Implémenter la **récupération de confiance** (passive + active)
7. Ajouter les **indicateurs UI** d'essais restants

## Fichiers à modifier

D'après `contexte_jeu_complet.md` :
- `lib/data.ts` — POKEDEX (ajouter spawnWeight si manquant), nouvelles constantes SPAWN_PROFILES, BIOME_SPAWN_PROFILE, TRUST_PROFILE_MULTIPLIER
- `lib/game-context.tsx` — fonctions `seedSpawns`, `decreaseBiomeTrust`, tick (récupération passive), capture (récupération active)
- `app/biomes/[slug]/page.tsx` — appel de seedSpawns avec les nouveaux paramètres
- `app/biomes/[slug]/capture/page.tsx` — anti-spam, indicateurs UI

⚠️ **Avant toute modification**, lis ces fichiers pour comprendre :
- Le format actuel de POKEDEX (captureRate déjà présent ?)
- Comment seedSpawns choisit les Pokémon (probabilités existantes ?)
- Où est stocké l'état d'une session de capture (failCount sera-t-il dans l'état global ou local ?)

## Tâche 1 — Vérifier/corriger les captureRate (151 entrées)

Pour chaque Pokémon dans POKEDEX, vérifier que `captureRate` correspond à la valeur Gen 1 canonique. Voici la table complète :

```typescript
// Reference Gen 1 captureRate (source: Bulbapedia)
const CAPTURE_RATES: Record<number, number> = {
  // Starters et famille
  1: 45, 2: 45, 3: 45, 4: 45, 5: 45, 6: 45, 7: 45, 8: 45, 9: 45,
  // Insectes
  10: 255, 11: 120, 12: 45, 13: 255, 14: 120, 15: 45,
  // Volatiles et rongeurs
  16: 255, 17: 120, 18: 45, 19: 255, 20: 127, 21: 255, 22: 90,
  // Serpents et félins
  23: 255, 24: 90, 25: 190, 26: 75, 27: 255, 28: 90,
  // Nidoran
  29: 235, 30: 120, 31: 45, 32: 235, 33: 120, 34: 45,
  // Fée et compagnons
  35: 150, 36: 25, 37: 190, 38: 75, 39: 170, 40: 50, 41: 255, 42: 90,
  // Plantes
  43: 190, 44: 120, 45: 45, 46: 190, 47: 75, 48: 190, 49: 75,
  // Sol et félin
  50: 255, 51: 50, 52: 255, 53: 90,
  // Aquatiques 1
  54: 190, 55: 75,
  // Singes
  56: 190, 57: 75,
  // Canins
  58: 190, 59: 75,
  // Aquatiques 2
  60: 255, 61: 120, 62: 45,
  // Psy Abra
  63: 200, 64: 100, 65: 50,
  // Combat Machoc
  66: 180, 67: 90, 68: 45,
  // Plantes carnivores
  69: 255, 70: 120, 71: 45,
  // Méduses
  72: 190, 73: 60,
  // Rochers
  74: 255, 75: 120, 76: 45,
  // Chevaux feu
  77: 190, 78: 60,
  // Psy aquatiques
  79: 190, 80: 75,
  // Acier électrique
  81: 190, 82: 60,
  // Volatiles divers
  83: 45, 84: 190, 85: 45,
  // Phoques
  86: 190, 87: 75,
  // Toxiques
  88: 190, 89: 75,
  // Crustacés
  90: 190, 91: 60,
  // Spectres
  92: 190, 93: 90, 94: 45,
  // Onix
  95: 45,
  // Hypnose
  96: 190, 97: 75,
  // Crabes
  98: 225, 99: 60,
  // Voltorbe
  100: 190, 101: 60,
  // Œufs
  102: 90, 103: 45,
  // Osselait
  104: 190, 105: 75,
  // Combat divers
  106: 45, 107: 45, 108: 45,
  // Smogo
  109: 190, 110: 60,
  // Rhinocorne
  111: 120, 112: 60,
  // Spéciaux
  113: 30, 114: 45, 115: 45,
  // Hypocampe
  116: 225, 117: 75,
  // Poissons
  118: 225, 119: 60,
  // Étoiles
  120: 225, 121: 60,
  // M. Mime
  122: 45,
  // Insectes finaux
  123: 45, 124: 45, 125: 45, 126: 45, 127: 45, 128: 45,
  // Magicarpe
  129: 255, 130: 45,
  // Lokhlass
  131: 45,
  // Métamorph et Évoli
  132: 35, 133: 45, 134: 45, 135: 45, 136: 45,
  // Porygon
  137: 45,
  // Fossiles
  138: 45, 139: 45, 140: 45, 141: 45, 142: 45,
  // Ronflex
  143: 25,
  // Légendaires oiseaux
  144: 3, 145: 3, 146: 3,
  // Dragons
  147: 45, 148: 45, 149: 45,
  // Légendaires Psy
  150: 3, 151: 45,
};
```

Pour chaque Pokémon, comparer avec la valeur actuelle dans POKEDEX. Corriger les divergences.

## Tâche 2 — Ajouter spawnWeight aux légendaires

Étendre l'interface des entrées POKEDEX :

```typescript
interface PokedexEntry {
  // ... champs existants
  spawnWeight?: number;  // défaut 1.0 si non spécifié
}
```

Définir les poids :

```typescript
const SPAWN_WEIGHTS: Record<number, number> = {
  144: 1.0,   // Artikodin (partage Montagne avec Électhor)
  145: 1.0,   // Électhor
  146: 0.2,   // Sulfura (seul légendaire Volcan → réduit fortement)
  150: 0.5,   // Mewtwo
  151: 0.5,   // Mew
};
```

Pour les Pokémon non listés, `spawnWeight` reste undefined (traité comme 1.0).

## Tâche 3 — Profils de spawn par biome

Créer les constantes :

```typescript
export type SpawnProfile = 'discovery' | 'exploration' | 'depth' | 'sanctuary';

export const SPAWN_PROFILES: Record<SpawnProfile, Record<Rarity, number>> = {
  discovery: {
    very_common: 0.45,
    common: 0.30,
    uncommon: 0.18,
    rare: 0.06,
    very_rare: 0.01,
    legendary: 0.00,
  },
  exploration: {
    very_common: 0.25,
    common: 0.35,
    uncommon: 0.25,
    rare: 0.12,
    very_rare: 0.03,
    legendary: 0.00,
  },
  depth: {
    very_common: 0.10,
    common: 0.25,
    uncommon: 0.35,
    rare: 0.20,
    very_rare: 0.08,
    legendary: 0.02,
  },
  sanctuary: {
    very_common: 0.05,
    common: 0.20,
    uncommon: 0.30,
    rare: 0.25,
    very_rare: 0.15,
    legendary: 0.05,
  },
};

export const BIOME_SPAWN_PROFILE: Record<BiomeId, SpawnProfile> = {
  forest: 'discovery',
  prairie: 'discovery',
  swamp: 'exploration',
  shore: 'exploration',
  meadow: 'exploration',
  cave: 'depth',
  coast: 'depth',
  mountain: 'depth',
  volcano: 'depth',
  ruins: 'sanctuary',
};

export const TRUST_PROFILE_MULTIPLIER: Record<SpawnProfile, number> = {
  discovery: 0.3,
  exploration: 0.7,
  depth: 1.0,
  sanctuary: 1.3,
};
```

## Tâche 4 — Nouvelle logique de spawn

Refactor `seedSpawns()` pour utiliser les profils + spawnWeight + confiance :

```typescript
function getSpawnProbabilities(
  biome: BiomeId,
  trust: number
): Record<Rarity, number> {
  const profile = BIOME_SPAWN_PROFILE[biome];
  const baseProbs = SPAWN_PROFILES[profile];
  const trustMult = TRUST_PROFILE_MULTIPLIER[profile];
  const trustMod = ((trust - 50) / 500) * trustMult;

  const adjusted: Record<Rarity, number> = {
    very_common: baseProbs.very_common - trustMod * 0.5,
    common: baseProbs.common - trustMod * 0.3,
    uncommon: baseProbs.uncommon + trustMod * 0.1,
    rare: baseProbs.rare + trustMod * 0.4,
    very_rare: baseProbs.very_rare + trustMod * 0.2,
    legendary: baseProbs.legendary + trustMod * 0.1,
  };

  // Clamper >= 0 et renormaliser
  const clamped = Object.fromEntries(
    Object.entries(adjusted).map(([k, v]) => [k, Math.max(0, v)])
  ) as Record<Rarity, number>;
  const sum = Object.values(clamped).reduce((a, b) => a + b, 0);
  return Object.fromEntries(
    Object.entries(clamped).map(([k, v]) => [k, v / sum])
  ) as Record<Rarity, number>;
}

function pickRarity(probs: Record<Rarity, number>): Rarity {
  const roll = Math.random();
  let cumul = 0;
  const order: Rarity[] = ['very_common', 'common', 'uncommon', 'rare', 'very_rare', 'legendary'];
  for (const r of order) {
    cumul += probs[r];
    if (roll <= cumul) return r;
  }
  return 'very_common';
}

function pickPokemonInRarity(
  candidates: PokedexEntry[]
): PokedexEntry | null {
  const totalWeight = candidates.reduce(
    (sum, p) => sum + (p.spawnWeight ?? 1.0),
    0
  );

  // Si poids total < 1.0, chance de rate (re-roll vers rareté inférieure)
  if (totalWeight < 1.0 && Math.random() > totalWeight) {
    return null;
  }

  let roll = Math.random() * totalWeight;
  for (const p of candidates) {
    roll -= p.spawnWeight ?? 1.0;
    if (roll <= 0) return p;
  }
  return candidates[candidates.length - 1];
}

function pickSpawnFromBiome(
  biome: BiomeId,
  trust: number,
  pokedex: PokedexEntry[]
): PokedexEntry {
  const biomePokemon = pokedex.filter(p => p.biome === biome);
  const probs = getSpawnProbabilities(biome, trust);

  // Boucle de tirage avec gestion du rate
  for (let attempt = 0; attempt < 10; attempt++) {
    const rarity = pickRarity(probs);
    const candidates = biomePokemon.filter(p => p.rarity === rarity);
    if (candidates.length === 0) continue;  // pas de Pokémon de cette rareté ici
    const picked = pickPokemonInRarity(candidates);
    if (picked !== null) return picked;
  }

  // Fallback : retourner un common ou very_common
  const fallback = biomePokemon.find(p => p.rarity === 'common' || p.rarity === 'very_common');
  return fallback ?? biomePokemon[0];
}
```

⚠️ Si le code actuel choisit aléatoirement parmi les Pokémon du biome sans tenir compte de la rareté, c'est un gros refactor. Bien tester.

## Tâche 5 — Système anti-spam (disparition après 5 échecs)

### Structure étendue

Étendre la structure d'un Pokémon spawné dans le biome :

```typescript
interface SpawnedPokemon {
  id: number;
  position: { x: number; y: number };
  // ... champs existants
  failCount: number;  // ajouté, initialisé à 0
}
```

### Logique dans la page capture

Dans `app/biomes/[slug]/capture/page.tsx`, modifier la fonction d'échec :

```typescript
function handleCaptureFail(spawned: SpawnedPokemon) {
  spawned.failCount++;
  decreaseBiomeTrust(biome, 5);

  if (spawned.failCount >= 5) {
    // Animation de fuite (utiliser une classe CSS existante ou nouvelle)
    playSound('flee');  // optionnel si son disponible
    removeSpawn(spawned);
    pushToast(`${pokemon.name} s'enfuit !`, { type: 'warning' });
    // Pas de pénalité supplémentaire de trust (les 5 échecs ont déjà décrémenté)
    router.push(`/biomes/${biome}`);
    return;
  }

  // Comportement actuel : shake + flash rouge + son
  playCaptureFail();
}
```

### Indicateur visuel d'essais restants

Dans le panneau capture, afficher après le 2e échec :

```typescript
const remaining = 5 - spawned.failCount;
let warning = '';
if (spawned.failCount === 2) warning = 'Le Pokémon est méfiant...';
else if (spawned.failCount === 3) warning = `Encore ${remaining} essais avant qu'il s'enfuie`;
else if (spawned.failCount === 4) warning = `⚠️ Dernier essai avant la fuite !`;

// Afficher warning dans l'UI si non vide
```

Style suggéré : texte orange/jaune en dessous du sprite du Pokémon. La couleur intensifie aux essais 3-4.

## Tâche 6 — Récupération de la confiance

Dans `lib/game-context.tsx`, ajouter :

### Recharge passive (dans le ticker)

```typescript
// Dans le tick principal (tous les 3s)
const passiveTrustInterval = 10 * 60 * 1000;  // 10 min en ms
if (now - lastTrustTick > passiveTrustInterval) {
  for (const biomeId of Object.keys(biomeTrust) as BiomeId[]) {
    biomeTrust[biomeId] = Math.min(100, biomeTrust[biomeId] + 1);
  }
  lastTrustTick = now;
}
```

Stocker `lastTrustTick` dans le localStorage `pk:lastTrustTick` pour persister.

### Recharge active (à la capture réussie)

Dans la fonction `handleCaptureSuccess` :

```typescript
biomeTrust[biome] = Math.min(100, biomeTrust[biome] + 5);
```

### Plafond et plancher

Vérifier que toutes les modifications de `biomeTrust` respectent :
```typescript
biomeTrust[biome] = clamp(value, 0, 100);
```

## Tâche 7 — Tech CA-3 (vérification)

Le contexte mentionne `techBonus (CA-1 : +10%, CA-3 : +20% la nuit)`. Vérifier que :
- CA-1 est bien appliqué `× 1.10` sur le taux de capture
- CA-3 est bien appliqué `× 1.20` uniquement entre 20h et 6h (heure du jeu)

Si la logique CA-3 n'est pas implémentée, l'ajouter.

## Critères de validation

À la fin, exécuter dans cet ordre :

1. **`npm run build`** — doit passer avec **0 erreur TypeScript strict**.

2. **Test des captureRate** :
   - Script de vérification : pour chaque Pokémon dans POKEDEX, comparer `captureRate` avec la table de référence. Lister toutes les divergences corrigées.

3. **Test des profils de spawn** (script simulé) :
   - Simuler 1000 spawns en Forêt (discovery, trust=50). Compter par rareté. Résultats attendus :
     - very_common : ~450 (±30)
     - common : ~300 (±20)
     - uncommon : ~180 (±15)
     - rare : ~60 (±10)
     - very_rare : ~10 (±5)
     - legendary : 0
   - Idem en Ruines (sanctuary, trust=50) :
     - very_common : ~50, common : ~200, uncommon : ~300, rare : ~250, very_rare : ~150, legendary : ~50
   - Idem en Volcan trust=50, vérifier que Sulfura apparaît ~0.4% du temps (sur 1000 → ~4 fois)

4. **Test anti-spam** :
   - Capturer un Pokémon en mode dev (tricher inventaire pour avoir des Poké Balls)
   - Sur un Pokémon rare (idéalement capturer un Bulbi en Forêt), tenter 5 fois avec une Poké Ball nue
   - Vérifier qu'au 5e échec :
     - Le toast "X s'enfuit !" apparaît
     - Le joueur est redirigé vers le biome
     - Le Pokémon est retiré du biome
     - Le biomeTrust a diminué de 25 (5×5)

5. **Test confiance recharge** :
   - Réussir une capture, vérifier que `biomeTrust[biome]` augmente de 5
   - Avancer artificiellement le temps (modifier `lastTrustTick`), vérifier que +1 trust est appliqué après 10 min

6. **Test runtime UI** :
   - Lancer `npm run dev`
   - Aller en Forêt, cliquer sur un Pokémon
   - Sur la page capture, échouer 3 fois (utiliser un Pokémon difficile ou bidouiller pour avoir un mauvais taux)
   - Vérifier que les messages d'avertissement apparaissent aux essais 2, 3 et 4

## Contraintes importantes

- **Pas de refactor non demandé** : ne touche que ce qui est lié à la capture et au spawn
- **Performance** : `seedSpawns` ne doit pas s'exécuter à chaque tick. Idéalement, il génère 3-5 Pokémon au chargement du biome et chaque Pokémon a sa propre durée de vie
- **Typage strict** : aucun `any`, aucun `@ts-ignore`
- **Préservation des sauvegardes** : un joueur existant avec une confiance dans la fourchette [0, 100] doit voir son état préservé. Si la valeur est hors range (cas bug ancien), clamper à 50 au chargement
- **Pas de modification de** : `lib/audio.ts`, `lib/music.ts`, `app/globals.css` (sauf si nouveau keyframe pour l'animation de fuite)

## Livrables attendus

À la fin, fournis :
1. Liste des fichiers modifiés avec diffs résumés
2. Confirmation que `npm run build` passe
3. Résultats des tests de simulation (1000 spawns par biome) avec écarts à la moyenne attendue
4. Captures runtime (anti-spam, indicateurs, recharge confiance)
5. Liste des captureRate corrigés (si divergences trouvées)
6. Toute incohérence ou question rencontrée
