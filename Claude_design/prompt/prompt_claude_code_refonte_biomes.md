# Prompt Claude Code — Refonte de la répartition des Pokémon par biome (v2)

## Contexte

Pokénclos est un jeu idle Pokémon sans combat (Next.js 16 App Router, TypeScript strict). Les Pokémon, biomes et leurs associations sont définis dans `lib/data.ts`.

L'équilibrage actuel souffre de 3 problèmes :
1. **Early-game bloqué** : aucune source `stone` accessible niv. 0 → impossible de crafter la Poké Ball de base (recette : `5 leaf + 2 stone`)
2. **Évolutions groupées** : trop de familles ont tous leurs stades dans le même biome (Forêt = 3 stades de Bulbizarre, Volcan = 3 stades de Salamèche, etc.)
3. **Biomes mal calibrés** : Clairière Sauvage (niv. tech) a 18 Pokémon dont 11 rares (pot de miel), Plage de Sable (niv. 4) n'en a que 8

## Objectif

Appliquer la **nouvelle répartition v2** définie ci-dessous, en touchant **uniquement** ce qui est nécessaire :
- Réassigner certains Pokémon à de nouveaux biomes
- Ajuster les recettes affectées (Super Ball : `2 stardust` → `1 stardust`)
- Booster l'inventaire de départ (+5 stone, +2 nut)
- **Ne pas modifier** : sprites, types Pokémon, captureRate, mécaniques de jeu, UI

## Fichiers à modifier

D'après `contexte_jeu_complet.md` :
- `lib/data.ts` : POKEDEX, BIOMES, RECIPES, et la liste des Pokémon par biome
- `lib/game-context.tsx` : valeurs initiales de l'inventaire (`createInitialInventory` ou équivalent)

⚠️ **Avant toute modification**, lis ces fichiers pour comprendre la structure exacte des types (PokedexEntry, BiomeData, Recipe, Inventory) et adapte le format de tes changements en conséquence. Ne suppose pas la structure — vérifie.

## Tâche 1 — Réassignations de Pokémon (25 mouvements)

Pour chaque ligne, le Pokémon doit être **retiré** de son biome actuel et **ajouté** au nouveau biome avec la rareté indiquée. Si le Pokémon n'a pas de biome (cas Smogo retiré dans une autre passe), il faut juste l'ajouter.

| # | Nom | Biome actuel | Nouveau biome | Rareté |
|---|-----|--------------|---------------|--------|
| 003 | Florizarre | forest | meadow | rare |
| 006 | Dracaufeu | volcano | mountain | rare |
| 007 | Carapuce | coast | shore | uncommon |
| 012 | Papilusion | forest | prairie | uncommon |
| 015 | Dardargnan | swamp | forest | uncommon |
| 020 | Rattatac | prairie | forest | common |
| 022 | Rapasdepic | prairie | mountain | common |
| 024 | Arbok | prairie | swamp | uncommon |
| 027 | Sabelette | cave | prairie | uncommon |
| 042 | Nosféralto | cave | ruins | common |
| 047 | Parasect | forest | cave | uncommon |
| 053 | Persian | prairie | meadow | uncommon |
| 055 | Akwakwak | swamp | coast | uncommon |
| 059 | Arcanin | volcano | mountain | uncommon |
| 062 | Tartard | swamp | coast | uncommon |
| 068 | Mackogneur | mountain | cave | rare |
| 074 | Racaillou | cave | forest | common |
| 080 | Flagadoss | swamp | coast | uncommon |
| 082 | Magnéton | mountain | cave | uncommon |
| 087 | Lamantine | shore | coast | uncommon |
| 103 | Noadkoko | forest | meadow | rare |
| 112 | Rhinoféros | cave | mountain | uncommon |
| 113 | Leveinard | meadow | shore | rare |
| 115 | Kangourex | meadow | shore | rare |
| 117 | Hypocéan | swamp | coast | uncommon |
| 128 | Tauros | meadow | prairie | rare |
| 134 | Aquali | coast | shore | rare |
| 140 | Kabuto | coast | cave | rare |
| 141 | Kabutops | coast | cave | rare |
| 143 | Ronflex | meadow | forest | very_rare |
| 149 | Dracolosse | coast | mountain | very_rare |

⚠️ **Cas spécial Smogo (109)** : doit rester en `swamp` mais sa rareté passe de `common` à `very_common`.

⚠️ **Pas de duplication** : chaque Pokémon n'apparaît que dans un seul biome après la refonte (les versions précédentes du jeu autorisaient des duplications dans certains cas — ce n'est plus le cas).

## Tâche 2 — État final attendu par biome

Après les modifications, chaque biome doit contenir **exactement** ces Pokémon. Utilise cette liste comme **vérification finale**.

### forest (Forêt Émeraude) — 13 Pokémon
001 Bulbizarre uncommon, 002 Herbizarre uncommon, 010 Caterpie very_common, 011 Chrysacier common, 015 Dardargnan uncommon, 020 Rattatac common, 046 Paras common, 074 Racaillou common, 102 Noeunoeuf uncommon, 114 Saquedeneu uncommon, 123 Insécateur rare, 127 Scarabrute rare, 143 Ronflex very_rare

### prairie (Prairie Dorée) — 23 Pokémon
012 Papilusion uncommon, 016 Roucool very_common, 017 Roucoups common, 019 Rattata very_common, 021 Piaf very_common, 023 Abo common, 025 Pikachu common, 027 Sabelette uncommon, 029 Nidoran-F common, 030 Nidorina common, 032 Nidoran-M common, 033 Nidorino common, 035 Mélofée common, 039 Rondoudou common, 043 Mystherbe common, 044 Ortide common, 048 Mimitoss common, 052 Miaouss common, 069 Chétiflor common, 070 Boustiflor common, 084 Doduo common, 100 Voltorbe common, 128 Tauros rare

### meadow (Clairière Sauvage) — 17 Pokémon
003 Florizarre rare, 018 Roucarnage uncommon, 026 Raichu uncommon, 031 Nidoqueen rare, 034 Nidoking rare, 036 Mélodelfe uncommon, 040 Grodoudou uncommon, 045 Rafflesia rare, 053 Persian uncommon, 071 Empiflor rare, 083 Canarticho rare, 085 Dodrio rare, 101 Électrode uncommon, 103 Noadkoko rare, 108 Excelangue rare, 133 Évoli uncommon, 135 Voltali rare

### swamp (Marécage Brumeux) — 12 Pokémon
013 Aspicot very_common, 014 Coconfort common, 024 Arbok uncommon, 054 Psykokwak common, 060 Ptitard common, 061 Têtarte common, 079 Ramoloss common, 088 Tadmorv common, 089 Grotadmorv uncommon, 109 Smogo very_common, 110 Smogogo uncommon, 116 Hypotrempe common

### shore (Plage de Sable) — 11 Pokémon
007 Carapuce uncommon, 072 Tentacool common, 086 Otaria common, 090 Amonita common, 098 Krabby common, 113 Leveinard rare, 115 Kangourex rare, 118 Poissirène common, 120 Stari common, 129 Magicarpe very_common, 134 Aquali rare

### coast (Côte Rocheuse) — 17 Pokémon
008 Carabaffe uncommon, 009 Tortank rare, 055 Akwakwak uncommon, 062 Tartard uncommon, 073 Tentacruel uncommon, 080 Flagadoss uncommon, 087 Lamantine uncommon, 091 Amonistar uncommon, 099 Krabboss uncommon, 117 Hypocéan uncommon, 119 Poissoroy uncommon, 121 Staross uncommon, 130 Léviator very_rare, 138 Amonita-f rare, 139 Amonistar-f rare, 147 Minidraco very_rare, 148 Draco very_rare

### cave (Caverne de Mica) — 16 Pokémon
028 Sablaireau uncommon, 041 Nosferapti very_common, 047 Parasect uncommon, 049 Aéromite uncommon, 050 Taupiqueur common, 051 Triopikeur common, 068 Mackogneur rare, 075 Gravalanch common, 076 Grolem rare, 082 Magnéton uncommon, 095 Onix rare, 104 Osselait common, 105 Ossatueur uncommon, 111 Rhinocorne common, 140 Kabuto rare, 141 Kabutops rare

### mountain (Montagne Neigeuse) — 18 Pokémon
006 Dracaufeu rare, 022 Rapasdepic common, 056 Férosinge common, 057 Colossinge uncommon, 059 Arcanin uncommon, 066 Machoc common, 067 Machopeur common, 081 Magnéti common, 106 Kicklee rare, 107 Tygnon rare, 112 Rhinoféros uncommon, 124 Lippoutou rare, 125 Élektek rare, 131 Lokhlass rare, 142 Aérodactyl very_rare, 144 Artikodin legendary, 145 Électhor legendary, 149 Dracolosse very_rare

### volcano (Volcan Ardent) — 10 Pokémon
004 Salamèche uncommon, 005 Reptincel uncommon, 037 Goupix common, 038 Feunard uncommon, 058 Caninos common, 077 Ponyta common, 078 Galopa uncommon, 126 Magmar rare, 136 Pyroli rare, 146 Sulfura legendary

### ruins (Ruines Oubliées) — 14 Pokémon
042 Nosféralto common, 063 Abra common, 064 Kadabra uncommon, 065 Alakazam uncommon, 092 Fantominus common, 093 Spectrum common, 094 Ectoplasma rare, 096 Soporifik common, 097 Hypno uncommon, 122 M. Mime rare, 132 Métamorph very_rare, 137 Porygon very_rare, 150 Mewtwo legendary, 151 Mew legendary

**Total : 151 Pokémon**. Vérifie qu'aucun n'est en double et qu'aucun ne manque.

## Tâche 3 — Recette Super Ball

Dans `lib/data.ts`, modifier la recette de la Super Ball :

**Avant** :
```typescript
{
  id: 'superball',
  ingredients: { leaf: 5, stardust: 2, water: 3 },
  output: { superball: 2 },
  // ...
}
```

**Après** :
```typescript
{
  id: 'superball',
  ingredients: { leaf: 5, stardust: 1, water: 3 },
  output: { superball: 2 },
  // ...
}
```

Adapter à la structure réelle du code (vérifie d'abord le format).

## Tâche 4 — Inventaire de départ

Dans `lib/game-context.tsx` (ou le fichier qui définit `createInitialInventory`), ajouter **+5 stone et +2 nut** aux ressources de départ.

**État actuel** (d'après contexte_jeu_complet.md) :
```
inventory: 20× pokeball + 10× superball + 5× hyperball
         + 20× oran + 20× water + 3× leaf
```

**État cible** :
```
inventory: 20× pokeball + 10× superball + 5× hyperball
         + 20× oran + 20× water + 3× leaf
         + 5× stone + 2× nut
```

## Critères de validation

À la fin, exécuter dans cet ordre :

1. **`npm run build`** — doit passer avec **0 erreur TypeScript strict**, 0 warning bloquant. Le projet est en strict mode (cf. contexte technique).

2. **Cohérence des données** — créer/exécuter un script de vérification rapide (peut être un fichier temporaire en `/tmp` ou un test inline) qui vérifie :
   - Total des Pokémon par biome = **151** au total
   - **Aucun Pokémon n'apparaît dans 2 biomes**
   - **Tous les IDs Pokédex 1-151 sont présents**
   - Les nombres par biome correspondent exactement aux totaux indiqués dans la Tâche 2

3. **Pas de régression UI** — démarrer `npm run dev`, ouvrir `/biomes` et vérifier visuellement que :
   - Les 10 biomes s'affichent
   - Les compteurs Pokémon par biome correspondent
   - Aucune erreur console
   - L'inventaire de départ (nouveau dresseur) inclut bien 5 stone et 2 nut

## Contraintes importantes

- **Pas de refactor** : modifie uniquement les lignes nécessaires. Ne réorganise pas `lib/data.ts`.
- **Pas de Tailwind** : le projet utilise des CSS variables custom, pas Tailwind.
- **Pas de `next/image`** : utilise `<img>` standard si besoin (mais ces tâches ne devraient pas toucher d'images).
- **Pas de commentaires superflus** : la convention du projet est "pas de commentaires sauf si le WHY est non-obvie".
- **Respecter le typage strict** : aucun `any`, aucun `@ts-ignore`. Si un type doit évoluer pour accommoder un changement, fais-le proprement.
- **Ne touche pas aux fichiers** : `app/globals.css`, `components/shell.tsx`, `lib/audio.ts`, `lib/music.ts`, `hooks/useAuthGuard.ts`. Aucun changement nécessaire là.

## Livrables attendus

À la fin, fournis :
1. Liste des fichiers modifiés (avec un diff résumé par fichier si possible)
2. Confirmation que `npm run build` passe
3. Résultat du script de vérification de cohérence
4. Toute incohérence ou question rencontrée pendant l'exécution

Si tu rencontres une structure de données inattendue (ex: les biomes ne sont pas stockés comme prévu, les Pokémon sont définis ailleurs), **arrête-toi et demande clarification** plutôt que de deviner.
