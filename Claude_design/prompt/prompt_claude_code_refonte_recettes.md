# Prompt Claude Code — Refonte des recettes et capacité d'enclos (v2)

## Contexte

Pokénclos est un jeu idle Pokémon sans combat (Next.js 16 App Router, TypeScript strict). Les recettes de craft sont définies dans `lib/data.ts` (constante `RECIPES` ou équivalent).

**Prérequis** : les refontes biomes et drops doivent être appliquées **avant** ce prompt. Si ce n'est pas le cas, les applique d'abord (voir prompts précédents).

## Objectifs

1. Ajuster 4 recettes pour résoudre les goulots économiques (peche, sitrus, stardust)
2. Définir les coûts des 5 paliers d'extension d'enclos (jusqu'ici non précisés)
3. Plafonner la capacité d'enclos à **42 places maximum**
4. Garantir que le Pokédex permanent fonctionne (Pokémon vendus comptent toujours)

## Fichiers à modifier

D'après `contexte_jeu_complet.md` :
- `lib/data.ts` — RECIPES, constantes de coûts d'extension
- `lib/game-context.tsx` — logique d'extension d'enclos (`penExtensions`, capacité max), gestion de la vente vs Pokédex
- `app/elevage/page.tsx` — affichage du bouton "Étendre l'enclos" avec le coût correct
- Éventuellement `components/shell.tsx` si le compteur Pokédex `X/151` ne prend pas déjà en compte les vendus

⚠️ **Avant toute modification**, lis ces fichiers pour comprendre :
- Le format exact des recettes (structure `Recipe`)
- Comment est stocké `penExtensions` (number simple ? array de niveaux acquis ?)
- Comment est calculée la capacité actuelle (formule `12 + penExtensions * 6` probable mais à vérifier)
- Si le compteur Pokédex utilise déjà `soldIds` (mentionné dans le contexte)

**Ne suppose pas la structure** — vérifie d'abord.

## Tâche 1 — Modifications de recettes existantes (4 changements)

### 1.1 — Super Ball

⚠️ Si la refonte biomes (prompt précédent) a déjà appliqué ce changement, **passer cette sous-tâche**.

**Avant** : `5 leaf + 2 stardust + 3 water` → 2 superballs
**Après** : `5 leaf + 1 stardust + 3 water` → 2 superballs

### 1.2 — Appât Baie Sitrus

**Avant** : `5 sitrus + 1 nut` → 1 bait_sitrus
**Après** : `3 sitrus + 1 nut` → 1 bait_sitrus

### 1.3 — Appât Doux

**Avant** : `4 peche + 1 milk` → 1 sweet
**Après** : `2 peche + 1 milk` → 1 sweet

### 1.4 — Coussin de bonheur

**Avant** : `3 nectar + 1 milk + 4 peche` → 1 cushion
**Après** : `3 nectar + 1 milk + 2 peche` → 1 cushion

## Tâche 2 — Drop secondaire `peche` : 12% → 20%

⚠️ Si la refonte drops (prompt précédent) n'a pas encore été appliquée, intégrer ce changement à ses tables. Sinon, modifier la constante `SECONDARY_DROPS` (ou équivalent) :

```typescript
{
  resource: 'peche',
  probability: 0.20,  // était 0.12
  condition: { type: 'primary_resource', resource: 'nectar' },
},
```

Justification : le goulot `peche` est devenu critique avec les recettes Coussin et Doux qui en demandent (même réduites). Passer de 12% à 20% rend le goulot soutenable.

## Tâche 3 — Extensions d'enclos (5 paliers, plafond 42)

### Structure proposée

Définir une nouvelle constante exportée dans `lib/data.ts` :

```typescript
export const PEN_EXTENSIONS: Array<{
  level: number;       // niveau d'extension (1-5)
  capacity: number;    // capacité totale APRÈS cette extension
  cost: Partial<Record<ResourceId, number>>;
  minTrainerLevel: number;
}> = [
  {
    level: 1,
    capacity: 18,
    cost: { stone: 20, nut: 5, silk: 10 },
    minTrainerLevel: 2,
  },
  {
    level: 2,
    capacity: 24,
    cost: { stone: 50, nut: 15, silk: 25 },
    minTrainerLevel: 4,
  },
  {
    level: 3,
    capacity: 30,
    cost: { stone: 100, nut: 30, silk: 50 },
    minTrainerLevel: 6,
  },
  {
    level: 4,
    capacity: 36,
    cost: { stone: 200, nut: 60, silk: 100 },
    minTrainerLevel: 8,
  },
  {
    level: 5,
    capacity: 42,
    cost: { stone: 400, nut: 120, silk: 200 },
    minTrainerLevel: 10,
  },
];

export const PEN_BASE_CAPACITY = 12;
export const PEN_MAX_CAPACITY = 42;
export const PEN_MAX_EXTENSIONS = 5;
```

### Logique de capacité actuelle

```typescript
function getPenCapacity(penExtensions: number): number {
  if (penExtensions <= 0) return PEN_BASE_CAPACITY;
  const ext = PEN_EXTENSIONS[Math.min(penExtensions, PEN_MAX_EXTENSIONS) - 1];
  return ext.capacity;
}
```

⚠️ Si le code actuel utilise une formule arithmétique `12 + penExtensions * 6` qui donne aussi 42 au max, c'est OK — mais cette formule n'arrête pas à 5 extensions. Il faut **plafonner** :

```typescript
function canExtendPen(penExtensions: number): boolean {
  return penExtensions < PEN_MAX_EXTENSIONS;
}
```

### UI du bouton d'extension

Dans `app/elevage/page.tsx`, modifier le bouton "Étendre l'enclos" pour :
1. Afficher le **coût exact du prochain palier** (lire dans `PEN_EXTENSIONS[penExtensions]`)
2. Désactiver si :
   - `penExtensions >= PEN_MAX_EXTENSIONS` (afficher "Capacité max atteinte (42)")
   - `trainer.level < ext.minTrainerLevel` (afficher "Niveau X requis")
   - Ressources insuffisantes (afficher "Manque X stone, Y nut..." en rouge)
3. Au clic, consommer les ressources et incrémenter `penExtensions`

## Tâche 4 — Pokédex permanent

Vérifier que le système `soldIds` du contexte est bien utilisé pour le compteur Pokédex.

### État attendu

D'après `contexte_jeu_complet.md` :
> Le Pokémon vendu est ajouté à `soldIds` (compte pour le Pokédex)
> compteur "X/151 capturés" (basé sur espèces dans élevage + vendues + vues)

### Vérifications

1. Dans `components/shell.tsx` (ou `lib/game-context.tsx`), trouver la logique du compteur Pokédex.
2. S'assurer que le calcul est :
   ```typescript
   const uniqueSpecies = new Set<number>();
   for (const entry of elevage) uniqueSpecies.add(entry.id);
   for (const id of soldIds) uniqueSpecies.add(id);
   // Ajouter aussi les `vues` si applicable (?)
   const dexCount = uniqueSpecies.size;
   ```
3. Vérifier qu'il y a déjà un `useMemo([elevage, soldIds])` autour de ce calcul (mentionné dans le contexte technique).

Si le code actuel **ne** compte **pas** déjà les vendus, le corriger.

### Logique de vente

Vérifier que lors d'une vente :
1. Le Pokémon est retiré de `elevage`
2. Son ID est ajouté à `soldIds` (si pas déjà présent)
3. L'XP est crédité au dresseur
4. Aucune autre action destructive (le starter ne peut pas être vendu — déjà géré ?)

⚠️ Test important : capturer un Pokémon, le vendre, vérifier que le compteur Pokédex **n'a pas décrémenté**.

## Tâche 5 — Capacité d'inventaire ressources

Question subsidiaire : y a-t-il un plafond actuel sur la quantité de chaque ressource dans l'inventaire ?

Si non, c'est OK — le joueur peut accumuler 400+ stone pour l'extension 5.
Si oui (ex: plafond à 99 ou 999), il faut le retirer ou augmenter à 9999 pour permettre l'extension 5 max (400 stone requis).

Vérifier et adapter si nécessaire.

## Critères de validation

À la fin, exécuter dans cet ordre :

1. **`npm run build`** — doit passer avec **0 erreur TypeScript strict**.

2. **Test runtime** :
   - Démarrer `npm run dev`
   - Créer un nouveau dresseur
   - Vérifier que l'inventaire de départ contient bien 5 stone + 2 nut (de la refonte biomes)
   - Ouvrir `/craft`, vérifier que les 4 recettes modifiées affichent les nouveaux coûts :
     - Super Ball : 5 leaf + **1 stardust** + 3 water
     - Appât Baie Sitrus : **3 sitrus** + 1 nut
     - Appât Doux : **2 peche** + 1 milk
     - Coussin de bonheur : 3 nectar + 1 milk + **2 peche**
   - Ouvrir `/elevage`, vérifier que le bouton "Étendre l'enclos" affiche le coût de l'extension 1 (`20 stone + 5 nut + 10 silk`) et que c'est désactivé tant que le dresseur est < niv. 2
   - Tricher temporairement l'inventaire (via dev tools ou code temporaire) : ajouter 20 stone + 5 nut + 10 silk, monter à niv. 2
   - Cliquer "Étendre l'enclos" → vérifier que capacité passe à 18 et que les ressources sont consommées

3. **Test Pokédex permanent** :
   - Capturer un Pokémon
   - Noter la valeur du compteur Pokédex (ex: 2/151)
   - Vendre ce Pokémon depuis `/elevage`
   - Vérifier que le compteur reste à 2/151 (et non 1/151)

4. **Test de butée maximale** :
   - Tricher temporairement : monter `penExtensions` à 5 et `trainer.level` à 10
   - Vérifier que le bouton "Étendre l'enclos" affiche "Capacité max atteinte (42)" et est désactivé
   - Vérifier que la capacité affichée est bien 42

## Contraintes importantes

- **Pas de refactor non demandé** : les seules choses à toucher sont les recettes, le système d'extensions, et la vérification du Pokédex permanent.
- **Typage strict** : aucun `any`, aucun `@ts-ignore`.
- **Convention du projet** : pas de commentaires sauf si le WHY est non-obvie.
- **Pas de modification de** : `lib/audio.ts`, `lib/music.ts`, `app/globals.css`.
- **Préservation des données utilisateur** : si un joueur existant a déjà étendu son enclos plusieurs fois, son `penExtensions` doit rester valide. Si la valeur dépasse 5 (jeu sans plafond avant), la clamper silencieusement à 5 à la lecture sans casser sa partie.

## Livrables attendus

À la fin, fournis :
1. Liste des fichiers modifiés avec diffs résumés
2. Confirmation que `npm run build` passe
3. Captures/résumé des tests runtime (vente → Pokédex inchangé, extension fonctionne, butée 42 OK)
4. Toute incohérence ou question rencontrée

Si tu rencontres une structure de données inattendue, **arrête-toi et demande clarification** plutôt que de deviner.
