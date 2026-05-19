# Prompt Claude Code — Refonte du système de drops Pokémon (v2)

## Contexte

Pokénclos est un jeu idle Pokémon sans combat (Next.js 16 App Router, TypeScript strict). Les Pokémon produisent passivement des ressources via un ticker (toutes les 3 secondes), selon leur `dropResource`, leur rareté, leur bonheur et leur santé.

**Prérequis** : la refonte des biomes (prompt précédent) doit être appliquée **avant** ce prompt. Si ce n'est pas le cas, applique-le d'abord.

## Objectifs

1. Calibrer précisément les **quantités** et **temps de drop** selon la rareté
2. Ajuster la formule de **multiplicateur de bonheur** sur la quantité ET sur le temps
3. Ajouter un **système de drops secondaires** : chaque drop principal peut déclencher des rolls indépendants sur des ressources bonus (baies, noix)
4. Définir les **sources des baies et noix** qui n'existaient pas dans le jeu

## Fichiers à modifier

D'après `contexte_jeu_complet.md` :
- `lib/data.ts` — POKEDEX (drops par Pokémon), constantes de rareté
- `lib/game-context.tsx` — fonction de tick qui calcule la production de ressources, formules de bonheur/timer

⚠️ **Avant toute modification**, lis ces fichiers pour comprendre la structure exacte du tick, le format des entrées Pokédex, le typage de `dropResource`, et comment les drops sont actuellement gérés. **Ne suppose pas la structure** — vérifie.

## Tâche 1 — Nouvelle table de production par rareté

Remplacer (ou créer) la table de quantités par rareté. Si elle existe déjà sous une autre forme (ex: code en dur dans le tick), refactor proprement vers une constante exportée.

```typescript
export const DROP_QUANTITY_BY_RARITY: Record<Rarity, number> = {
  very_common: 1,
  common: 1,
  uncommon: 2,
  rare: 3,
  very_rare: 4,
  legendary: 5,
};

export const DROP_BASE_MINUTES_BY_RARITY: Record<Rarity, number> = {
  very_common: 5,
  common: 6,
  uncommon: 8,
  rare: 10,
  very_rare: 13,
  legendary: 15,
};
```

⚠️ Le contexte indique que le code actuel utilise "légendaire ×5, very_common ×1" — vérifier si common/uncommon/rare/very_rare étaient déjà définis ou s'il faut combler le trou.

## Tâche 2 — Nouvelles formules de bonheur

Remplacer la formule du timer de drop et celle de la quantité par les formules suivantes.

### Modificateur du temps de drop (bonheur)

```typescript
function getDropTimeModifier(bonheur: number): number {
  if (bonheur >= 100) return 1.0;
  if (bonheur >= 50) return 1.5;
  if (bonheur > 0) return 2.5;
  return 3.0;
}
```

### Modificateur de quantité (bonheur)

Cette formule **existe déjà** dans le contexte (×1.5 si ≥80%, ×1.0 si ≥50%, ×0.6 si ≥20%, ×0.2 si <20%). À conserver telle quelle, mais centraliser dans une fonction nommée :

```typescript
function getDropQuantityModifier(bonheur: number): number {
  if (bonheur >= 80) return 1.5;
  if (bonheur >= 50) return 1.0;
  if (bonheur >= 20) return 0.6;
  return 0.2;
}
```

### Formules finales du tick

```typescript
// Temps avant prochain drop (en minutes)
const baseMinutes = DROP_BASE_MINUTES_BY_RARITY[pokemon.rarity];
const timeMult = getDropTimeModifier(entry.bonheur);
const sickPenalty = entry.sante === 0 ? 10 : 1;
const nextDropMinutes = baseMinutes * timeMult * sickPenalty;

// Quantité au moment du drop
const baseQty = DROP_QUANTITY_BY_RARITY[pokemon.rarity];
const qtyMult = getDropQuantityModifier(entry.bonheur);
const techBonus = techUnlocked('EL-5') && entry.bonheur >= 80 ? 1 : 0;
const finalQty = Math.floor(baseQty * qtyMult) + techBonus;
```

⚠️ **Cas particulier** : si `finalQty` est 0 (cas bonheur très bas + Pokémon very_common), produire quand même au minimum 1 unité — sinon un Pokémon malheureux ne produit jamais, ce qui crée un état bloqué.

## Tâche 3 — Système de drops secondaires

À chaque drop principal, faire des **rolls indépendants** pour les drops secondaires applicables. Cumul possible mais plafonné à 3 ressources secondaires par tick.

### Tables de configuration

```typescript
export type SecondaryDropCondition =
  | { type: 'primary_resource'; resource: ResourceId }
  | { type: 'biome'; biomes: BiomeId[] }
  | { type: 'rarity_min'; rarity: Rarity }
  | { type: 'and'; conditions: SecondaryDropCondition[] }
  | { type: 'or'; conditions: SecondaryDropCondition[] };

export const SECONDARY_DROPS: Array<{
  resource: ResourceId;
  probability: number;  // 0–1
  condition: SecondaryDropCondition;
}> = [
  {
    resource: 'nut',
    probability: 0.20,
    condition: {
      type: 'or',
      conditions: [
        { type: 'primary_resource', resource: 'leaf' },
        { type: 'primary_resource', resource: 'mushroom' },
      ],
    },
  },
  {
    resource: 'oran',
    probability: 0.15,
    condition: {
      type: 'or',
      conditions: [
        { type: 'primary_resource', resource: 'leaf' },
        { type: 'biome', biomes: ['forest', 'prairie'] },
      ],
    },
  },
  {
    resource: 'peche',
    probability: 0.12,
    condition: { type: 'primary_resource', resource: 'nectar' },
  },
  {
    resource: 'kika',
    probability: 0.10,
    condition: { type: 'primary_resource', resource: 'ember' },
  },
  {
    resource: 'pamtre',
    probability: 0.08,
    condition: {
      type: 'and',
      conditions: [
        { type: 'primary_resource', resource: 'water' },
        { type: 'biome', biomes: ['swamp'] },
      ],
    },
  },
  {
    resource: 'sitrus',
    probability: 0.08,
    condition: {
      type: 'or',
      conditions: [
        {
          type: 'and',
          conditions: [
            { type: 'primary_resource', resource: 'leaf' },
            { type: 'rarity_min', rarity: 'rare' },
          ],
        },
        { type: 'biome', biomes: ['volcano'] },
      ],
    },
  },
];
```

### Fonction de roll

```typescript
function rollSecondaryDrops(
  pokemon: PokedexEntry,
  biome: BiomeId,
): Array<{ resource: ResourceId; quantity: number }> {
  const eligibleDrops = SECONDARY_DROPS.filter(drop =>
    evaluateCondition(drop.condition, pokemon, biome)
  );

  const successful = eligibleDrops.filter(drop => Math.random() < drop.probability);

  // Plafond : max 3 drops secondaires par tick.
  // Si plus de 3 réussissent, garder les 3 les moins probables (les plus rares).
  const sorted = successful.sort((a, b) => a.probability - b.probability);
  const kept = sorted.slice(0, 3);

  return kept.map(drop => ({ resource: drop.resource, quantity: 1 }));
}

function evaluateCondition(
  condition: SecondaryDropCondition,
  pokemon: PokedexEntry,
  biome: BiomeId,
): boolean {
  switch (condition.type) {
    case 'primary_resource':
      return pokemon.dropResource === condition.resource;
    case 'biome':
      return condition.biomes.includes(biome);
    case 'rarity_min': {
      const order: Rarity[] = ['very_common', 'common', 'uncommon', 'rare', 'very_rare', 'legendary'];
      return order.indexOf(pokemon.rarity) >= order.indexOf(condition.rarity);
    }
    case 'and':
      return condition.conditions.every(c => evaluateCondition(c, pokemon, biome));
    case 'or':
      return condition.conditions.some(c => evaluateCondition(c, pokemon, biome));
  }
}
```

⚠️ Si les types `ResourceId`, `BiomeId`, `Rarity`, `PokedexEntry` existent déjà sous d'autres noms ou structures dans le code, **adapter** plutôt que de créer des doublons.

## Tâche 4 — Intégration dans le tick

Dans la fonction de tick qui produit les ressources (probablement dans `lib/game-context.tsx`), modifier le bloc de drop pour :

1. Calculer la quantité finale du drop principal selon les nouvelles formules
2. Ajouter la quantité à `inventory.resources[dropResource]`
3. Créer un toast pour le drop principal
4. Appeler `rollSecondaryDrops(pokemon, biome)` pour générer les drops bonus
5. Pour chaque drop secondaire, ajouter à l'inventaire et créer un toast distinct
6. Réinitialiser le timer avec la nouvelle formule de temps

```typescript
// Exemple de structure attendue (à adapter au code réel)
if (entry.drop.t <= 0) {
  const pokemon = POKEDEX[entry.id];
  const biome = entry.biome ?? findPokemonBiome(entry.id);

  // Drop principal
  const baseQty = DROP_QUANTITY_BY_RARITY[pokemon.rarity];
  const qtyMult = getDropQuantityModifier(entry.bonheur);
  const techBonus = isTechUnlocked('EL-5') && entry.bonheur >= 80 ? 1 : 0;
  const primaryQty = Math.max(1, Math.floor(baseQty * qtyMult) + techBonus);

  addResource(pokemon.dropResource, primaryQty);
  pushDropToast(pokemon, pokemon.dropResource, primaryQty);

  // Drops secondaires
  const secondaries = rollSecondaryDrops(pokemon, biome);
  for (const sec of secondaries) {
    addResource(sec.resource, sec.quantity);
    pushDropToast(pokemon, sec.resource, sec.quantity, { secondary: true });
  }

  // Reset timer
  const baseMin = DROP_BASE_MINUTES_BY_RARITY[pokemon.rarity];
  const timeMult = getDropTimeModifier(entry.bonheur);
  const sickPenalty = entry.sante === 0 ? 10 : 1;
  entry.drop.t = baseMin * 60 * timeMult * sickPenalty;
}
```

## Tâche 5 — Ressources à ajouter à l'inventaire si absentes

Les ressources `nut`, `oran`, `peche`, `kika`, `pamtre`, `sitrus` sont supposées exister dans `RESOURCES` (cf. document `ressources_et_items.md`). Vérifier qu'elles sont toutes définies dans `lib/data.ts` avec les bons IDs/labels/icônes. Si une manque, l'ajouter selon ce tableau :

| ID | Label | Icône | Catégorie |
|----|-------|-------|-----------|
| oran | Baie Oran | 🫐 | Nourriture |
| sitrus | Baie Sitrus | 🍊 | Nourriture |
| pamtre | Baie Pamtre | 🫒 | Nourriture |
| kika | Baie Kika | 🌶️ | Nourriture |
| peche | Baie Pêche | 🍑 | Nourriture |
| nut | Coque de noix | 🌰 | Matériau |

## Tâche 6 — Tests de cohérence

Créer un script de test simple (peut être un fichier `.test.ts` ou un script de vérification temporaire) qui valide :

1. **Quantité minimale** : aucun Pokémon ne produit 0 ressource au tick (même très_common × bonheur 0% × 0.2 doit donner 1 minimum grâce au `Math.max(1, ...)`)

2. **Cohérence des temps** :
   - very_common bonheur 100% sain : 5 min exactement
   - very_common bonheur 0% sain : 15 min (×3)
   - very_common bonheur 100% sante=0 : 50 min (×10)
   - legendary bonheur 100% : 15 min
   - legendary bonheur 0% sante=0 : 450 min (×3 ×10)

3. **Drops secondaires** : un Bulbizarre (leaf, Forêt, uncommon) doit être éligible à :
   - `nut` (leaf ✓) — 20%
   - `oran` (leaf ✓ OU forest ✓) — 15%
   - **PAS** `sitrus` (leaf OUI mais rarity_min rare ✗)
   - **PAS** `peche` (pas nectar)
   - **PAS** `kika` (pas ember)
   - **PAS** `pamtre` (pas water)

4. **Plafond de 3** : générer artificiellement un Pokémon éligible à 5 drops secondaires (cas théorique), vérifier que seuls 3 sont retournés et que ce sont bien les 3 plus rares.

## Tâche 7 — Drops principaux par Pokémon (151 entrées)

Le tableau complet des `dropResource` par Pokémon est dans le fichier `drops_v2.md`. Vérifier que chaque Pokémon dans POKEDEX a bien le `dropResource` indiqué dans ce fichier.

**Référence** (les drops principaux doivent correspondre exactement) :

```
001 Bulbizarre → leaf      002 Herbizarre → leaf    003 Florizarre → nectar
004 Salamèche → ember      005 Reptincel → ember    006 Dracaufeu → ember
007 Carapuce → water       008 Carabaffe → water    009 Tortank → shell
010 Caterpie → silk        011 Chrysacier → silk    012 Papilusion → feather
013 Aspicot → silk         014 Coconfort → silk     015 Dardargnan → ecto
016 Roucool → feather      017 Roucoups → feather   018 Roucarnage → feather
019 Rattata → viande       020 Rattatac → viande    021 Piaf → feather
022 Rapasdepic → feather   023 Abo → ecto           024 Arbok → ecto
025 Pikachu → spark        026 Raichu → spark       027 Sabelette → stone
028 Sablaireau → stone     029 Nidoran-F → ecto     030 Nidorina → ecto
031 Nidoqueen → stone      032 Nidoran-M → ecto     033 Nidorino → ecto
034 Nidoking → stone       035 Mélofée → nectar     036 Mélodelfe → nectar
037 Goupix → ember         038 Feunard → ember      039 Rondoudou → milk
040 Grodoudou → milk       041 Nosferapti → ecto    042 Nosféralto → ecto
043 Mystherbe → leaf       044 Ortide → leaf        045 Rafflesia → nectar
046 Paras → mushroom       047 Parasect → mushroom  048 Mimitoss → ecto
049 Aéromite → silk        050 Taupiqueur → stone   051 Triopikeur → stone
052 Miaouss → viande       053 Persian → viande     054 Psykokwak → water
055 Akwakwak → water       056 Férosinge → viande   057 Colossinge → viande
058 Caninos → ember        059 Arcanin → ember      060 Ptitard → water
061 Têtarte → water        062 Tartard → shell      063 Abra → mushroom
064 Kadabra → mushroom     065 Alakazam → mushroom  066 Machoc → stone
067 Machopeur → stone      068 Mackogneur → stone   069 Chétiflor → leaf
070 Boustiflor → leaf      071 Empiflor → nectar    072 Tentacool → shell
073 Tentacruel → shell     074 Racaillou → stone    075 Gravalanch → stone
076 Grolem → stardust      077 Ponyta → ember       078 Galopa → ember
079 Ramoloss → water       080 Flagadoss → shell    081 Magnéti → spark
082 Magnéton → spark       083 Canarticho → feather 084 Doduo → feather
085 Dodrio → feather       086 Otaria → water       087 Lamantine → water
088 Tadmorv → ecto         089 Grotadmorv → ecto    090 Amonita → shell
091 Amonistar → stardust   092 Fantominus → ecto    093 Spectrum → ecto
094 Ectoplasma → ecto      095 Onix → stardust      096 Soporifik → mushroom
097 Hypno → mushroom       098 Krabby → shell       099 Krabboss → shell
100 Voltorbe → spark       101 Électrode → spark    102 Noeunoeuf → leaf
103 Noadkoko → nectar      104 Osselait → stone     105 Ossatueur → stone
106 Kicklee → viande       107 Tygnon → viande      108 Excelangue → viande
109 Smogo → ecto           110 Smogogo → ecto       111 Rhinocorne → stone
112 Rhinoféros → stardust  113 Leveinard → milk     114 Saquedeneu → leaf
115 Kangourex → viande     116 Hypotrempe → water   117 Hypocéan → water
118 Poissirène → water     119 Poissoroy → water    120 Stari → shell
121 Staross → stardust     122 M. Mime → mushroom   123 Insécateur → silk
124 Lippoutou → mushroom   125 Élektek → spark      126 Magmar → ember
127 Scarabrute → silk      128 Tauros → viande      129 Magicarpe → water
130 Léviator → shell       131 Lokhlass → water     132 Métamorph → mushroom
133 Évoli → viande         134 Aquali → water       135 Voltali → spark
136 Pyroli → ember         137 Porygon → spark      138 Amonita-f → shell
139 Amonistar-f → stardust 140 Kabuto → stone       141 Kabutops → stardust
142 Aérodactyl → stardust  143 Ronflex → milk       144 Artikodin → stone
145 Électhor → spark       146 Sulfura → ember      147 Minidraco → stardust
148 Draco → stardust       149 Dracolosse → stardust 150 Mewtwo → mushroom
151 Mew → nectar
```

Pour chaque Pokémon dans POKEDEX, comparer `dropResource` avec cette table. Corriger toute divergence.

## Critères de validation

À la fin, exécuter dans cet ordre :

1. **`npm run build`** — doit passer avec **0 erreur TypeScript strict**.

2. **Script de simulation économique** — créer un fichier temporaire `/tmp/simulate-drops.ts` ou équivalent qui :
   - Simule 1h de production pour un enclos de 6 Pokémon early-game (Bulbi, Mystherbe, Caterpie, Racaillou, Sabelette, Rondoudou) à bonheur 80%, santé 100
   - Affiche les ressources produites
   - **Résultat attendu** :
     - leaf ≈ 60-80
     - stone ≈ 60-80
     - silk ≈ 15-20
     - milk ≈ 12-15
     - oran ≈ 5-15 (drop secondaire ~15% sur les 6 Pokémon)
     - nut ≈ 8-12 (drop secondaire ~20% sur Bulbi/Mystherbe/Paras-like)

3. **Test runtime** :
   - Démarrer `npm run dev`
   - Créer un nouveau dresseur avec Bulbizarre starter
   - Attendre quelques ticks (modifier temporairement TICK_MS à 500ms pour accélérer le test)
   - Vérifier que des toasts de drop primaire ET secondaire apparaissent
   - Vérifier que l'inventaire augmente
   - Remettre TICK_MS à 3000ms avant commit

## Contraintes importantes

- **Pas de refactor non demandé** : modifie uniquement ce qui est nécessaire pour les drops. Si le tick fait d'autres choses (XP, jauges), ne pas y toucher.
- **Performance** : la fonction `evaluateCondition` est appelée à chaque tick pour chaque Pokémon × chaque drop secondaire. Si l'enclos contient 12 Pokémon × 6 drops secondaires = 72 évaluations par tick toutes les 3s = 24/s, ce qui est largement acceptable. Mais éviter les allocations inutiles dans la boucle (préférer des refs au lieu de recréer des arrays).
- **Toasts** : limiter à 4 toasts visibles (déjà géré dans le Shell selon le contexte), mais s'assurer que les drops secondaires n'inondent pas la pile. Si nécessaire, **regrouper** les drops d'un même Pokémon en un seul toast multiligne plutôt qu'un toast par ressource.
- **Typage strict** : aucun `any`, aucun `@ts-ignore`.
- **Pas de modification de** : `lib/audio.ts`, `lib/music.ts`, `components/shell.tsx` (sauf si vraiment nécessaire pour les toasts groupés), `app/globals.css`.

## Livrables attendus

À la fin, fournis :
1. Liste des fichiers modifiés avec un diff résumé
2. Confirmation que `npm run build` passe
3. Résultat de la simulation économique 1h
4. Capture/résumé du test runtime (toasts vus, inventaire avant/après)
5. Toute incohérence ou question rencontrée

Si tu rencontres une structure de données inattendue (ex: les drops sont gérés différemment, certains types n'existent pas), **arrête-toi et demande clarification** plutôt que de deviner.
