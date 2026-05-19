# Prompt Claude Code — Effets des techs (étape 2/2)

## Contexte

Pokénclos — jeu idle Pokémon, Next.js 16 App Router, TypeScript strict.

**Prérequis** : le prompt 1 (`prompt_claude_code_refonte_tech_structure.md`) doit avoir été appliqué avec succès. Les 23 nœuds, la structure, les sources de points et la migration doivent être en place.

Ce prompt implémente les **13 effets manquants** sur les techs définies dans le prompt 1. Les 5 effets déjà actifs (EX-1, EX-4, CA-1, CA-3, EL-5, EL-7) + 4 verrous de recettes (CA-2, CR-1, CR-3, CR-5) ne sont **pas touchés**.

## Objectifs

Implémenter les effets concrets de :

**Exploration** : EX-2, EX-3, EX-5, EX-6
**Élevage** : EL-1, EL-2, EL-3, EL-4
**Capture** : CA-4, CA-5
**Craft** : CR-2, CR-4, CR-6

## Fichiers à modifier (vue d'ensemble)

| Tech | Fichier(s) impactés |
|------|---------------------|
| EX-2 | `app/biomes/[slug]/page.tsx` (affichage noms) |
| EX-3 | `lib/game-context.tsx` (seedSpawns) |
| EX-5 | `lib/game-context.tsx` (decreaseBiomeTrust) |
| EX-6 | `lib/game-context.tsx` (persistance appâts) |
| EL-1 | `lib/game-context.tsx` (ticker — décroissance jauges) |
| EL-2 | `app/elevage/page.tsx` (gating UI reproduction) ou `lib/game-context.tsx` (tryBreed) |
| EL-3 | `lib/data.ts` (HATCH_DURATION) ou `lib/game-context.tsx` (logique éclosion) |
| EL-4 | `lib/game-context.tsx` (logique éclosion œufs) |
| CA-4 | `app/biomes/[slug]/capture/page.tsx` (anti-spam) |
| CA-5 | `app/biomes/[slug]/page.tsx` + `app/globals.css` (animation pulse) |
| CR-2 | `app/craft/page.tsx` + `lib/game-context.tsx` (logique craft) |
| CR-4 | `lib/data.ts` (RECIPES — nouvelle recette seawater→water) |
| CR-6 | `app/craft/page.tsx` + `lib/game-context.tsx` (logique craft) |

⚠️ **Avant chaque modification**, lis le fichier concerné pour comprendre la structure existante. Ne suppose pas, vérifie.

## Convention d'utilisation des techs

Pour vérifier si une tech est débloquée, utilise la fonction existante (probablement `getTechState(id) === 'on'` ou similaire). N'invente pas une nouvelle API.

```typescript
// Pattern à utiliser dans la logique métier
const isEX5Active = getTechState('EX-5') === 'on';
const isEL1Active = getTechState('EL-1') === 'on';
```

Dans le ticker (`lib/game-context.tsx`), un `techStateRef.current[id] === 'on'` est probablement déjà utilisé (cf. EL-5 existant). Suivre le même pattern.

---

## Tâche 1 — EX-2 : Vision Aiguisée

**Effet** : Les noms des Pokémon spawnés sont visibles sans survol.

**Fichier** : `app/biomes/[slug]/page.tsx`

**Logique actuelle (à adapter)** : le nom est probablement affiché en tooltip/hover. Modifier pour qu'il soit toujours visible si EX-2 est unlocked.

```tsx
// Au-dessus de chaque sprite Pokémon spawné
{getTechState('EX-2') === 'on' && (
  <div className="spawn-name-always">
    {POKEDEX.find(p => p.id === spawn.id)?.label}
  </div>
)}
```

Style CSS suggéré (à ajouter dans `app/globals.css` ou inline) :
```css
.spawn-name-always {
  position: absolute;
  bottom: -1.2rem;
  left: 50%;
  transform: translateX(-50%);
  font-size: 0.75rem;
  color: var(--text-secondary);
  background: var(--bg-elevated);
  padding: 0.1rem 0.3rem;
  border-radius: 4px;
  white-space: nowrap;
  pointer-events: none;
}
```

---

## Tâche 2 — EX-3 : Pisteur Aguerri

**Effet** : +1 Pokémon spawné par biome (3-5 → 4-6).

**Fichier** : `lib/game-context.tsx` (fonction `seedSpawns` ou équivalent)

**Logique** : trouver la formule qui calcule le nombre de spawns par biome. Probablement `randInt(3, 5)` ou `random(3, 6)`. Modifier pour ajouter +1 si EX-3 est actif :

```typescript
const baseCount = randInt(3, 5);  // ou la formule actuelle
const spawnCount = getTechState('EX-3') === 'on' ? baseCount + 1 : baseCount;
```

⚠️ Si la formule actuelle est différente (ex: dépend du biome), adapter en conservant la sémantique "+1".

---

## Tâche 3 — EX-5 : Confiance Lente

**Effet** : Réduit de 50% la décroissance de confiance de biome.

**Fichier** : `lib/game-context.tsx` (fonction `decreaseBiomeTrust` ou usage direct de la décroissance)

**Logique** : à chaque échec de capture, le trust diminue de 5. Si EX-5 actif, diminuer de 2 (arrondi à l'unité supérieure de 5 × 0.5).

```typescript
function decreaseBiomeTrust(biomeId: BiomeId, amount: number = 5): void {
  const finalAmount = getTechState('EX-5') === 'on' ? Math.ceil(amount * 0.5) : amount;
  biomeTrust[biomeId] = Math.max(0, biomeTrust[biomeId] - finalAmount);
}
```

⚠️ Si la décroissance est en dur dans la page capture (et non dans game-context), centraliser dans game-context au passage.

---

## Tâche 4 — EX-6 : Sentier Express

**Effet** : Les biomes mémorisent leur appât actif au changement de page (au lieu de reset).

**Fichier** : `lib/game-context.tsx` (logique d'appât)

**Logique** : actuellement, `activeBait` est probablement reset quand on quitte la page biome. Si EX-6 actif, persister l'appât dans le localStorage par biome.

```typescript
// État
activeBaits: Record<BiomeId, { baitId: ResourceId | null; expiresAt: number }>;

// Sauver l'appât quand activé
function activateBait(biomeId: BiomeId, baitId: ResourceId) {
  activeBaits[biomeId] = { baitId, expiresAt: Date.now() + 2 * 60 * 60 * 1000 };
  if (getTechState('EX-6') === 'on') {
    localStorage.setItem('pk:activeBaits', JSON.stringify(activeBaits));
  }
}

// Au chargement
function loadActiveBaits() {
  if (getTechState('EX-6') !== 'on') return {};  // pas de persistance sans la tech
  const saved = localStorage.getItem('pk:activeBaits');
  if (!saved) return {};
  const parsed = JSON.parse(saved);
  // Nettoyer les appâts expirés
  const now = Date.now();
  return Object.fromEntries(
    Object.entries(parsed).filter(([_, v]: any) => v.expiresAt > now)
  );
}
```

⚠️ Vérifier le format existant de l'état appât avant de modifier. Si déjà persistant, EX-6 contrôle juste la persistance ; sinon, ajouter le mécanisme.

---

## Tâche 5 — EL-1 : Confort Basique

**Effet** : Réduit de 30% la décroissance de faim et soif.

**Fichier** : `lib/game-context.tsx` (ticker, constantes DECAY)

**Logique** : trouver les constantes de décroissance (probablement `HUNGER_DECAY_PER_SEC`, `THIRST_DECAY_PER_SEC` ou inline dans le ticker). Appliquer ×0.7 si EL-1 actif.

```typescript
// Dans le ticker, pour chaque entrée d'élevage
const decayMult = techStateRef.current['EL-1'] === 'on' ? 0.7 : 1.0;
entry.faim -= HUNGER_DECAY_PER_SEC * TICK_SECS * decayMult;
entry.soif -= THIRST_DECAY_PER_SEC * TICK_SECS * decayMult;
```

⚠️ Le bonheur a sa propre décroissance — EL-1 affecte UNIQUEMENT faim et soif. Vérifier que le bonheur n'est pas modifié.

---

## Tâche 6 — EL-2 : Couvée

**Effet** : Débloque la reproduction (système d'œufs).

**Fichier** : `lib/game-context.tsx` (fonction `tryBreed` ou équivalent) + UI dans `app/elevage/page.tsx`

**Logique** :

```typescript
// Dans tryBreed (ou la fonction de reproduction)
function tryBreed(parentA: number, parentB: number): boolean {
  if (getTechState('EL-2') !== 'on') {
    pushToast('Reproduction non débloquée (EL-2 requise)', { type: 'warning' });
    return false;
  }
  // ... logique existante
}
```

Dans l'UI `app/elevage/page.tsx`, masquer ou griser les boutons "Reproduire" / sélection de couple si EL-2 non actif :

```tsx
{getTechState('EL-2') === 'on' ? (
  <button onClick={handleBreed}>Reproduire</button>
) : (
  <span className="locked-feature">🔒 Reproduction (EL-2 requise)</span>
)}
```

---

## Tâche 7 — EL-3 : Incubation Optimisée

**Effet** : Temps d'éclosion des œufs : 2h → 1h (-50%).

**Fichier** : `lib/data.ts` (constante HATCH_DURATION) + `lib/game-context.tsx` (création des œufs)

**Logique** :

```typescript
// Quand un œuf est créé
function createEgg(parentA: number, parentB: number): Egg {
  const baseDuration = HATCH_DURATION_MS;  // 2h en ms = 7_200_000
  const finalDuration = getTechState('EL-3') === 'on' ? baseDuration / 2 : baseDuration;
  return {
    id: generateEggId(),
    parents: [parentA, parentB],
    hatchAt: Date.now() + finalDuration,
    // ...
  };
}
```

⚠️ Le calcul est fait **à la création** de l'œuf, pas dynamiquement au tick. Donc si le joueur débloque EL-3 après avoir posé un œuf, l'œuf existant ne profite pas du bonus (c'est OK, c'est le comportement standard).

---

## Tâche 8 — EL-4 : Génétique Rare

**Effet** : 5% chance qu'un œuf produise une "forme rare" (drops ×1.5).

**Fichier** : `lib/game-context.tsx` (fonction d'éclosion d'œuf)

**Logique** :

```typescript
// Quand un œuf éclot
function hatchEgg(egg: Egg): ElevageEntry {
  const childId = selectChildSpecies(egg.parents);  // logique existante
  const isRare = getTechState('EL-4') === 'on' && Math.random() < 0.05;

  return {
    id: childId,
    rareForm: isRare,
    dropMultiplier: isRare ? 1.5 : 1.0,
    // ... autres champs
  };
}
```

⚠️ Étendre l'interface `ElevageEntry` pour inclure `rareForm: boolean` et `dropMultiplier: number`. Persister ces champs.

### Impact sur le drop

Dans le ticker, multiplier la quantité finale du drop par `dropMultiplier` :

```typescript
const finalQty = Math.max(1, Math.floor(baseQty * qtyMult * (entry.dropMultiplier ?? 1.0))) + techBonus;
```

### Indicateur visuel

Dans l'UI `/elevage`, marquer les formes rares avec une étoile ✨ ou un badge à côté du nom.

---

## Tâche 9 — CA-4 : Patience Stratégique

**Effet** : Les Pokémon ne s'enfuient qu'après 7 échecs au lieu de 5.

**Fichier** : `app/biomes/[slug]/capture/page.tsx` (logique anti-spam)

**Logique** :

```typescript
const maxFails = getTechState('CA-4') === 'on' ? 7 : 5;

function handleCaptureFail(spawned: SpawnedPokemon) {
  spawned.failCount++;
  decreaseBiomeTrust(biome, 5);

  if (spawned.failCount >= maxFails) {
    // Fuite
    pushToast(`${pokemon.name} s'enfuit !`);
    removeSpawn(spawned);
    router.push(`/biomes/${biome}`);
  }
}
```

⚠️ Les indicateurs UI d'essais restants (échecs 2-4 dans spec v2) doivent aussi tenir compte de CA-4 :

```typescript
const warningThreshold = maxFails - 3;  // 2 sans CA-4, 4 avec CA-4
if (spawned.failCount === warningThreshold) warning = 'Le Pokémon est méfiant...';
else if (spawned.failCount === maxFails - 2) warning = `Encore ${maxFails - spawned.failCount} essais avant qu'il s'enfuie`;
else if (spawned.failCount === maxFails - 1) warning = `⚠️ Dernier essai avant la fuite !`;
```

---

## Tâche 10 — CA-5 : Chasseur Légendaire

**Effet** : Les Pokémon légendaires spawnés sont visibles avec un sprite animé (pulse doré).

**Fichier** : `app/biomes/[slug]/page.tsx` (rendu des spawns) + `app/globals.css` (animation)

**Logique** :

```tsx
const isLegendary = LEGENDARY_IDS.includes(spawn.id);
const className = `spawn-sprite${isLegendary && getTechState('CA-5') === 'on' ? ' legendary-glow' : ''}`;

<div className={className}>
  <img src={getSprite(spawn.id)} alt={pokemon.label} />
</div>
```

**CSS** à ajouter dans `app/globals.css` :

```css
@keyframes legendaryGlow {
  0%, 100% {
    filter: drop-shadow(0 0 4px gold) drop-shadow(0 0 8px rgba(255, 215, 0, 0.5));
  }
  50% {
    filter: drop-shadow(0 0 12px gold) drop-shadow(0 0 24px rgba(255, 215, 0, 0.8));
  }
}

.legendary-glow {
  animation: legendaryGlow 2s ease-in-out infinite;
}
```

⚠️ Cet effet est purement visuel — ne change ni le taux de capture, ni le spawn rate. Indicateur d'aide pour le joueur, c'est tout.

---

## Tâche 11 — CR-2 : Optimisation Matérielle

**Effet** : -1 ingrédient mineur par craft (le plus rare est préservé).

**Fichier** : `app/craft/page.tsx` (affichage des recettes) + `lib/game-context.tsx` (consommation au craft)

**Logique** : créer une fonction utilitaire qui retourne les ingrédients réels d'une recette selon les techs actives.

```typescript
function getEffectiveIngredients(recipe: Recipe): RecipeIngredients {
  if (getTechState('CR-2') !== 'on') return recipe.ingredients;

  // Trier les ingrédients par quantité croissante (le moins quantitatif = "le plus rare")
  const sorted = Object.entries(recipe.ingredients)
    .sort(([, a], [, b]) => a - b);

  // Le premier (plus petite quantité) est préservé
  // Parmi les autres, réduire de 1 le premier avec quantité > 1
  const result = { ...recipe.ingredients };
  for (let i = 1; i < sorted.length; i++) {
    const [id, qty] = sorted[i];
    if (qty > 1) {
      result[id as ResourceId] = qty - 1;
      break;  // on ne réduit qu'un seul ingrédient
    }
  }

  return result;
}
```

⚠️ Cette fonction doit être utilisée **à la fois** :
1. Dans `app/craft/page.tsx` pour l'affichage du coût
2. Dans la fonction `craft()` de `lib/game-context.tsx` pour la consommation réelle

⚠️ **Cas edge** : si une recette n'a qu'un seul ingrédient (rare), CR-2 ne fait rien (cohérent : on préserve toujours au moins 1).

⚠️ **Cas edge** : si tous les ingrédients sont à quantité = 1 (rare), CR-2 ne réduit rien non plus. Tester avec la recette Appât Souterrain par exemple.

### Exemples concrets

| Recette | Sans CR-2 | Avec CR-2 |
|---------|-----------|-----------|
| Poké Ball | 5 leaf + 2 stone | 5 leaf + **1** stone (stone réduit, leaf le plus quantitatif est préservé... wait) |

**Correction de la logique** : "le plus rare" = celui avec **le moins** de quantité. Donc on **préserve** celui avec la **plus petite** quantité, et on réduit **un des autres**.

Pour Poké Ball (5 leaf + 2 stone) : stone est le plus rare (quantité 2 < 5), donc **préservé**. On réduit leaf : **4 leaf + 2 stone**. ✅

Reformulons :

```typescript
function getEffectiveIngredients(recipe: Recipe): RecipeIngredients {
  if (getTechState('CR-2') !== 'on') return recipe.ingredients;

  const entries = Object.entries(recipe.ingredients);
  if (entries.length <= 1) return recipe.ingredients;  // Pas d'optimisation possible

  // Trouver l'ingrédient avec la PLUS PETITE quantité = "le plus rare"
  let rarestId = entries[0][0];
  let rarestQty = entries[0][1];
  for (const [id, qty] of entries) {
    if (qty < rarestQty) {
      rarestId = id;
      rarestQty = qty;
    }
  }

  // Réduire de 1 le premier autre ingrédient avec qty > 1
  const result = { ...recipe.ingredients };
  for (const [id, qty] of entries) {
    if (id !== rarestId && qty > 1) {
      result[id as ResourceId] = qty - 1;
      break;
    }
  }

  return result;
}
```

### Recettes affectées (exemples)

| Recette | Sans CR-2 | Avec CR-2 |
|---------|-----------|-----------|
| Poké Ball | 5 leaf + 2 stone | **4** leaf + 2 stone |
| Super Ball | 5 leaf + 1 stardust + 3 water | **4** leaf + 1 stardust + 3 water |
| Hyper Ball | 4 stardust + 2 spark + 3 stone | 4 stardust + 2 spark + **2** stone |
| Appât Baie Oran | 3 oran + 2 leaf | **2** oran + 2 leaf |
| Appât Souterrain | 3 stone + 2 nut | **2** stone + 2 nut |

---

## Tâche 12 — CR-4 : Distillation

**Effet** : Convertit 1 seawater en 5 water via une nouvelle recette débloquée.

**Fichier** : `lib/data.ts` (RECIPES)

**Logique** : ajouter une nouvelle recette gated par CR-4.

```typescript
{
  id: 'distillation',
  label: 'Distillation',
  ingredients: { seawater: 1 },
  output: { water: 5 },
  unlockedBy: 'CR-4',
  category: 'utility',  // ou la catégorie existante adaptée
}
```

⚠️ Vérifier que `seawater` est bien défini dans RESOURCES (mentionné dans `ressources_et_items.md`). Si pas, l'ajouter.

⚠️ Vérifier que la catégorie de recettes existe. Sinon, ajouter à la catégorie générique.

⚠️ Pour que cette recette soit **utile**, il faut une source de seawater. D'après le contexte, seawater est récolté en Côte Rocheuse. Si la mécanique de récolte n'existe pas, créer un nœud à part (proposer un drop secondaire de seawater 30% en Côte Rocheuse, par exemple) — **mais c'est hors scope** pour ce prompt, juste à signaler.

---

## Tâche 13 — CR-6 : Production en Série

**Effet** : Tous les crafts produisent +1 unité.

**Fichier** : `app/craft/page.tsx` (affichage de l'output) + `lib/game-context.tsx` (logique craft)

**Logique** :

```typescript
function getEffectiveOutput(recipe: Recipe): RecipeOutput {
  if (getTechState('CR-6') !== 'on') return recipe.output;

  const result = { ...recipe.output };
  for (const id of Object.keys(result) as ResourceId[]) {
    result[id] = (result[id] ?? 0) + 1;
  }
  return result;
}
```

⚠️ Comme CR-2, à utiliser **à la fois** dans l'affichage et dans la fonction craft.

### Exemples concrets

| Recette | Sans CR-6 | Avec CR-6 |
|---------|-----------|-----------|
| Poké Ball | 3 | **4** |
| Super Ball | 2 | **3** |
| Hyper Ball | 1 | **2** |
| Appât Baie Oran | 1 | **2** |

---

## Tâche 14 — Tests d'intégration

Après tous les effets implémentés, créer un test/script qui vérifie :

```typescript
function testTechEffects() {
  // Test 1 : EL-1 réduit la décroissance
  enableTech('EL-1');
  const entry = createTestEntry({ faim: 100 });
  tick(60);  // 60 secondes simulées
  assert(entry.faim > expectedWithoutEL1, 'EL-1 should slow hunger decay');

  // Test 2 : EX-3 augmente les spawns
  enableTech('EX-3');
  const spawns = seedSpawns('forest');
  assert(spawns.length >= 4, 'EX-3 should give at least 4 spawns (vs 3 base)');

  // Test 3 : CR-2 réduit un ingrédient
  enableTech('CR-2');
  const pokeBall = getEffectiveIngredients(RECIPES.find(r => r.id === 'pokeball')!);
  assert(pokeBall.leaf === 4, 'CR-2 should reduce leaf cost of Poke Ball to 4');
  assert(pokeBall.stone === 2, 'CR-2 should preserve stone (rarest)');

  // Test 4 : CR-6 augmente l'output
  enableTech('CR-6');
  const output = getEffectiveOutput(RECIPES.find(r => r.id === 'pokeball')!);
  assert(output.pokeball === 4, 'CR-6 should give +1 Poke Ball');

  // Test 5 : EL-4 forme rare
  enableTech('EL-4');
  let rareCount = 0;
  for (let i = 0; i < 1000; i++) {
    const child = hatchEgg(testEgg);
    if (child.rareForm) rareCount++;
  }
  assert(rareCount >= 30 && rareCount <= 80, 'EL-4 should produce ~50 rare forms per 1000 hatches (±2σ)');

  // Test 6 : CA-4 patience
  enableTech('CA-4');
  const spawned = createTestSpawn();
  for (let i = 0; i < 6; i++) {
    handleCaptureFail(spawned);
  }
  assert(spawned.failCount === 6, 'CA-4: Pokemon should still be there after 6 fails');
  handleCaptureFail(spawned);
  assert(isFleed(spawned), 'CA-4: Pokemon should flee after 7 fails');

  console.log('✅ All tech effects tests passed');
}
```

## Critères de validation

1. **`npm run build`** — 0 erreur TypeScript strict
2. **Script de tests** ci-dessus passe
3. **Test runtime** :
   - Lancer `npm run dev`, créer un dresseur de test
   - Tricher pour débloquer EX-2 + EX-3 : vérifier que les noms apparaissent et que +1 spawn
   - Tricher pour débloquer EL-1 : laisser un Pokémon en élevage 1 min, vérifier que la faim a moins baissé (vs sans EL-1)
   - Tricher pour débloquer CR-6 : crafter une Poké Ball, vérifier output = 4
   - Tricher pour débloquer CR-2 : crafter une Poké Ball, vérifier coût = 4 leaf + 2 stone
4. **Test économique** : avec CR-2 + CR-6, calculer la nouvelle productivité d'une Poké Ball :
   - Coût : 4 leaf + 2 stone (au lieu de 5 + 2)
   - Output : 4 (au lieu de 3)
   - Efficacité : **+78%** (4 balls pour 6 ressources vs 3 balls pour 7 ressources)
   - Cohérent avec un endgame qui se sent puissant

## Contraintes importantes

- **Préserver les effets actifs existants** : EX-1, EX-4, CA-1, CA-3, EL-5, EL-7, CR-1, CR-3, CR-5, CA-2 ne doivent pas être cassés
- **Typage strict** : aucun `any`, aucun `@ts-ignore`
- **Performance** : `getEffectiveIngredients` et `getEffectiveOutput` sont appelées potentiellement à chaque rerender. Mémoïser avec `useMemo` si l'appelant est un composant React
- **Pas de modification de** : `lib/audio.ts`, `lib/music.ts`. Animations CSS uniquement si nécessaire
- **Migration douce** : aucune migration de données pour ce prompt (déjà fait dans le prompt 1)

## Livrables attendus

1. Liste des fichiers modifiés avec diffs résumés par tech
2. Confirmation que `npm run build` passe
3. Résultats du script de tests (6 tests minimum)
4. Captures runtime :
   - Forme rare visible dans /elevage (avec EL-4)
   - Légendaire qui pulse en or dans biome (avec CA-5)
   - Noms toujours visibles dans biome (avec EX-2)
   - Coût Poké Ball affiché à 4 leaf + 2 stone (avec CR-2)
5. Test économique avec/sans CR-2 + CR-6 (différence de productivité)
6. Toute incohérence ou question rencontrée

## Note finale

Une fois ce prompt appliqué, **tous les 23 nœuds tech ont leur effet implémenté**. Le jeu devrait être pleinement fonctionnel avec la spec v2 complète :
- ✅ Biomes redistribués
- ✅ Drops calibrés (primaires + secondaires)
- ✅ Recettes équilibrées
- ✅ Captures avec anti-spam et confiance
- ✅ Arbre tech 23 nœuds avec effets actifs
