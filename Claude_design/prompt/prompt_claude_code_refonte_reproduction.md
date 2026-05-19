# Prompt Claude Code — Système de reproduction et d'œufs (v2)

## Contexte

Pokénclos — jeu idle Pokémon, Next.js 16 App Router, TypeScript strict. Le système actuel a une fonction `tryBreed()` non gated et des constantes `HATCH_DURATION` mais le système d'œufs n'est pas pleinement fonctionnel.

**Prérequis recommandés** :
- Refonte biomes appliquée (les Pokémon doivent avoir leur biome final)
- Refonte tech structure (prompt 1 tech) appliquée — EL-2, EL-3, EL-4 existent comme nœuds
- Refonte tech effets (prompt 2 tech) — EL-3 et EL-4 peuvent être implémentés ici si pas encore fait

Si la refonte tech effets n'est pas encore appliquée, ce prompt implémente quand même EL-2 (gating), EL-3 (incubation -50%), EL-4 (forme rare 5%) dans le contexte de la reproduction. C'est l'occasion de les implémenter ensemble.

## Objectifs

1. Implémenter le **système de genre** (♂/♀) sur tous les Pokémon
2. Implémenter la **logique de compatibilité** (même espèce + genres opposés)
3. Implémenter la **création d'œufs** avec cooldown 2h sur les parents
4. Implémenter l'**incubation et l'éclosion** (avec EL-3 actif = -50%)
5. Implémenter le **bonus bébé** (bonheur initial 80%)
6. Implémenter **EL-4 forme rare** (5% chance, drops ×1.5)
7. Créer l'**UI de reproduction** dans `/elevage` sous l'enclos
8. Gérer la **migration des sauvegardes** existantes (attribution rétroactive de genre)
9. Stériliser les **5 légendaires** (Artikodin, Électhor, Sulfura, Mewtwo, Mew)

## Fichiers à modifier

- `lib/data.ts` — Nouvelles constantes (BREED_*, HATCH_*, LEGENDARY_IDS), types Egg et Gender
- `lib/game-context.tsx` — Logique de reproduction, ticker pour éclosion, migration au chargement
- `app/elevage/page.tsx` — Section reproduction sous l'enclos, sélecteur de parents, liste des œufs en cours
- `app/globals.css` — Styles pour la section reproduction et les badges genre/cooldown

⚠️ **Avant toute modification**, lis ces fichiers pour comprendre :
- La structure exacte de `ElevageEntry` (champs, ID unique d'entrée vs ID Pokédex)
- Comment `tryBreed()` est actuellement implémenté (à remplacer ou adapter)
- Comment le ticker gère les jauges (point d'insertion pour la vérification d'éclosion)
- Comment l'enclos est rendu dans `/elevage` (pour ajouter la section reproduction)

## Tâche 1 — Types et constantes

Dans `lib/data.ts`, ajouter :

```typescript
// Genre
export type Gender = 'male' | 'female' | null;  // null = stérile

// Liste des Pokémon stériles (légendaires uniquement)
export const LEGENDARY_IDS: number[] = [144, 145, 146, 150, 151];

export function assignGender(pokemonId: number): Gender {
  if (LEGENDARY_IDS.includes(pokemonId)) return null;
  return Math.random() < 0.5 ? 'male' : 'female';
}

// Reproduction
export const BREED_COOLDOWN_MS = 2 * 60 * 60 * 1000;       // 2h
export const BREED_COOLDOWN_NID_MS = 1.6 * 60 * 60 * 1000; // 1h36 avec Nid douillet
export const BREED_MIN_HAPPINESS = 50;
export const BREED_CHILD_HAPPINESS = 80;

// Éclosion
export const HATCH_DURATION_MS = 2 * 60 * 60 * 1000;       // 2h base
export const HATCH_DURATION_EL3_MS = 1 * 60 * 60 * 1000;   // 1h avec EL-3 (-50%)
export const HATCH_RETRY_DELAY_MS = 5 * 60 * 1000;         // 5min si enclos plein

// EL-4 forme rare
export const RARE_FORM_PROBABILITY = 0.05;
export const RARE_FORM_DROP_MULTIPLIER = 1.5;

// Type Egg
export interface Egg {
  id: string;                 // uuid
  speciesId: number;          // ID Pokédex de l'espèce
  createdAt: number;
  hatchAt: number;
  parentIds: [string, string]; // IDs uniques des entrées parents
  rareForm: boolean;          // déterminé à la création (caché du joueur)
}
```

## Tâche 2 — Extension de ElevageEntry

Étendre l'interface (préserver les champs existants) :

```typescript
interface ElevageEntry {
  // ... champs existants : entryId, id, label, bonheur, faim, soif, sante, drop, ...

  gender?: Gender;                  // ajouté
  breedCooldownUntil?: number;      // ajouté (timestamp ms)
  rareForm?: boolean;               // ajouté (par défaut false)
  dropMultiplier?: number;          // ajouté (1.0 par défaut, 1.5 si rareForm)
}
```

⚠️ **Important** : les nouveaux champs sont **optionnels** (`?`) pour préserver les sauvegardes existantes. Ils seront remplis lors de la migration.

## Tâche 3 — Migration des sauvegardes

Au chargement de l'enclos, attribuer un genre à chaque entrée qui n'en a pas :

```typescript
function migrateElevage(entries: ElevageEntry[]): { entries: ElevageEntry[]; migratedCount: number } {
  let migratedCount = 0;
  const migrated = entries.map(entry => {
    if (entry.gender !== undefined) return entry;
    migratedCount++;
    return {
      ...entry,
      gender: assignGender(entry.id),
      dropMultiplier: entry.dropMultiplier ?? 1.0,
    };
  });
  return { entries: migrated, migratedCount };
}
```

Appeler cette fonction **une seule fois** au chargement initial. Si `migratedCount > 0`, peut afficher un toast informatif :
```typescript
if (migratedCount > 0) {
  pushToast(`Génétique mise à jour pour ${migratedCount} Pokémon`, { type: 'info' });
}
```

## Tâche 4 — Logique de compatibilité

```typescript
export function canBreed(
  a: ElevageEntry,
  b: ElevageEntry,
  now: number = Date.now()
): { ok: boolean; reason?: string } {
  if (getTechState('EL-2') !== 'on') {
    return { ok: false, reason: 'Reproduction non débloquée (tech EL-2)' };
  }
  if (a.entryId === b.entryId) {
    return { ok: false, reason: 'Pokémon identique' };
  }
  if (a.id !== b.id) {
    return { ok: false, reason: 'Espèces différentes' };
  }
  if (a.gender === null || b.gender === null) {
    return { ok: false, reason: 'Pokémon stérile' };
  }
  if (a.gender === b.gender) {
    return { ok: false, reason: 'Genres identiques' };
  }
  if (a.sante === 0 || b.sante === 0) {
    return { ok: false, reason: 'Pokémon malade' };
  }
  if (a.bonheur < BREED_MIN_HAPPINESS || b.bonheur < BREED_MIN_HAPPINESS) {
    return { ok: false, reason: 'Bonheur insuffisant (50% min)' };
  }
  if (a.breedCooldownUntil && a.breedCooldownUntil > now) {
    return { ok: false, reason: `${a.label} en repos` };
  }
  if (b.breedCooldownUntil && b.breedCooldownUntil > now) {
    return { ok: false, reason: `${b.label} en repos` };
  }
  return { ok: true };
}
```

⚠️ Adapter `getTechState` à l'API existante.

## Tâche 5 — Création d'un œuf

Remplacer (ou créer si absent) la fonction de reproduction :

```typescript
function hasNidDouilletInPen(state: GameState): boolean {
  // Vérifier la présence d'au moins 1 Nid douillet dans les objets de l'enclos
  // À adapter selon comment les objets d'élevage sont stockés
  return state.inventory.nid > 0 || /* logique existante */ false;
}

export function tryBreed(state: GameState, parentAId: string, parentBId: string): { ok: boolean; egg?: Egg; reason?: string } {
  const a = state.elevage.find(e => e.entryId === parentAId);
  const b = state.elevage.find(e => e.entryId === parentBId);
  if (!a || !b) return { ok: false, reason: 'Parent introuvable' };

  const check = canBreed(a, b);
  if (!check.ok) return { ok: false, reason: check.reason };

  const now = Date.now();
  const techEL3Active = getTechState('EL-3') === 'on';
  const hatchDuration = techEL3Active ? HATCH_DURATION_EL3_MS : HATCH_DURATION_MS;

  const techEL4Active = getTechState('EL-4') === 'on';
  const isRare = techEL4Active && Math.random() < RARE_FORM_PROBABILITY;

  const hasNid = hasNidDouilletInPen(state);
  const cooldownMs = hasNid ? BREED_COOLDOWN_NID_MS : BREED_COOLDOWN_MS;

  // Créer l'œuf
  const egg: Egg = {
    id: generateUuid(),
    speciesId: a.id,
    createdAt: now,
    hatchAt: now + hatchDuration,
    parentIds: [parentAId, parentBId],
    rareForm: isRare,  // CACHÉ du joueur jusqu'à l'éclosion
  };

  // Appliquer cooldown
  a.breedCooldownUntil = now + cooldownMs;
  b.breedCooldownUntil = now + cooldownMs;

  // Ajouter à l'état
  state.eggs = [...(state.eggs ?? []), egg];

  pushToast(`🥚 Œuf de ${a.label} créé !`, { type: 'success' });

  return { ok: true, egg };
}
```

⚠️ Si `generateUuid` n'existe pas, utiliser `crypto.randomUUID()` ou une équivalence.

## Tâche 6 — Éclosion dans le ticker

Ajouter au ticker principal une vérification des œufs prêts :

```typescript
function tickEggs(state: GameState): void {
  if (!state.eggs || state.eggs.length === 0) return;
  const now = Date.now();
  const ready = state.eggs.filter(e => e.hatchAt <= now);
  if (ready.length === 0) return;

  const capacity = getPenCapacity(state.penExtensions);
  const remainingEggs: Egg[] = [];

  for (const egg of state.eggs) {
    if (egg.hatchAt > now) {
      remainingEggs.push(egg);
      continue;
    }

    // Vérifier la place
    if (state.elevage.length >= capacity) {
      // Enclos plein : repousser de 5 min
      pushToast(`🥚 Un œuf est prêt à éclore mais l'enclos est plein !`, { type: 'warning' });
      remainingEggs.push({
        ...egg,
        hatchAt: now + HATCH_RETRY_DELAY_MS,
      });
      continue;
    }

    // Éclosion
    hatchEgg(egg, state);
  }

  state.eggs = remainingEggs;
}

function hatchEgg(egg: Egg, state: GameState): void {
  const species = POKEDEX.find(p => p.id === egg.speciesId);
  if (!species) return;

  const newEntry: ElevageEntry = {
    entryId: generateUuid(),
    id: egg.speciesId,
    label: species.label,
    gender: assignGender(egg.speciesId),
    bonheur: BREED_CHILD_HAPPINESS,  // 80%
    faim: 100,
    soif: 100,
    sante: 100,
    rareForm: egg.rareForm,
    dropMultiplier: egg.rareForm ? RARE_FORM_DROP_MULTIPLIER : 1.0,
    drop: { t: getBaseDropTime(species.rarity) },  // à adapter à l'API existante
    addedAt: Date.now(),
    // ... autres champs requis par ElevageEntry
  };

  state.elevage.push(newEntry);

  // Mettre à jour le Pokédex
  if (state.capturedSpecies && !state.capturedSpecies.has(egg.speciesId)) {
    state.capturedSpecies.add(egg.speciesId);
  }

  // Toast (mentionner la forme rare seulement à l'éclosion)
  const rareLabel = egg.rareForm ? ' ✨ Forme rare !' : '';
  pushToast(`🥚 Œuf éclos : ${species.label}${rareLabel}`, { type: 'success' });
}
```

⚠️ Adapter à la structure réelle de `ElevageEntry` (champs requis, types). Ne pas oublier d'inclure tous les champs obligatoires.

## Tâche 7 — Impact sur les drops (rareForm)

Dans le ticker des drops (logique existante), multiplier la quantité finale par `dropMultiplier` si présent :

```typescript
// Dans le tick de drop existant
const baseQty = DROP_QUANTITY_BY_RARITY[pokemon.rarity];
const qtyMult = getDropQuantityModifier(entry.bonheur);
const techBonus = techStateRef.current['EL-5'] === 'on' && entry.bonheur >= 80 ? 1 : 0;
const rareMult = entry.dropMultiplier ?? 1.0;  // ← ajout
const finalQty = Math.max(1, Math.floor(baseQty * qtyMult * rareMult)) + techBonus;
```

## Tâche 8 — UI : Section reproduction dans /elevage

Ajouter une section sous l'enclos :

```tsx
function BreedingSection() {
  const { state, dispatch } = useGame();
  const isEL2Unlocked = getTechState('EL-2') === 'on';
  const eggs = state.eggs ?? [];
  const [parentAId, setParentAId] = useState<string>('');
  const [parentBId, setParentBId] = useState<string>('');

  const now = Date.now();
  const availableParents = useMemo(
    () => state.elevage.filter(p => p.gender !== null),
    [state.elevage]
  );

  const compatibleParents = useMemo(() => {
    if (!parentAId) return [];
    const a = state.elevage.find(p => p.entryId === parentAId);
    if (!a) return [];
    return state.elevage.filter(p => {
      if (p.entryId === parentAId) return false;
      return canBreed(a, p, now).ok;
    });
  }, [parentAId, state.elevage, now]);

  const canBreedNow = parentAId && parentBId && parentAId !== parentBId;

  function handleBreed() {
    const result = tryBreed(state, parentAId, parentBId);
    if (!result.ok) {
      pushToast(result.reason ?? 'Échec de reproduction', { type: 'error' });
      return;
    }
    setParentAId('');
    setParentBId('');
  }

  if (!isEL2Unlocked) {
    return (
      <section className="reproduction-section locked">
        <h2>Reproduction</h2>
        <div className="locked-message">
          🔒 Reproduction non débloquée — Débloquez la tech <strong>EL-2 Couvée</strong> dans l'arbre tech
        </div>
      </section>
    );
  }

  return (
    <section className="reproduction-section">
      <h2>Reproduction</h2>

      <div className="breed-pair-selector">
        <div className="parent-slot">
          <label>Parent 1</label>
          <select
            value={parentAId}
            onChange={e => { setParentAId(e.target.value); setParentBId(''); }}
          >
            <option value="">— Sélectionner —</option>
            {availableParents.map(p => (
              <option key={p.entryId} value={p.entryId}>
                {genderIcon(p.gender)} {p.label}
              </option>
            ))}
          </select>
        </div>

        <span className="breed-separator">+</span>

        <div className="parent-slot">
          <label>Parent 2</label>
          <select
            value={parentBId}
            onChange={e => setParentBId(e.target.value)}
            disabled={!parentAId}
          >
            <option value="">— Sélectionner —</option>
            {compatibleParents.map(p => (
              <option key={p.entryId} value={p.entryId}>
                {genderIcon(p.gender)} {p.label}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={handleBreed}
          disabled={!canBreedNow}
          className="breed-button"
        >
          🥚 Pondre un œuf
        </button>
      </div>

      {eggs.length > 0 && (
        <div className="eggs-list">
          <h3>Œufs en incubation ({eggs.length})</h3>
          {eggs.map(egg => <EggCard key={egg.id} egg={egg} />)}
        </div>
      )}
    </section>
  );
}

function genderIcon(g: Gender): string {
  if (g === 'male') return '♂';
  if (g === 'female') return '♀';
  return '⊘';
}

function EggCard({ egg }: { egg: Egg }) {
  const species = POKEDEX.find(p => p.id === egg.speciesId);
  const now = Date.now();
  const remaining = Math.max(0, egg.hatchAt - now);
  const total = egg.hatchAt - egg.createdAt;
  const progress = total > 0 ? 1 - remaining / total : 1;

  const remainingLabel = remaining < 60_000
    ? 'Éclosion imminente...'
    : remaining < 3600_000
      ? `${Math.floor(remaining / 60_000)} min restantes`
      : `${Math.floor(remaining / 3600_000)}h${Math.floor((remaining % 3600_000) / 60_000)}min`;

  return (
    <div className="egg-card">
      <div className="egg-icon">🥚</div>
      <div className="egg-info">
        <div className="egg-species">Œuf de {species?.label ?? '???'}</div>
        <div className="egg-progress">
          <div
            className="egg-progress-bar"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        <div className="egg-remaining">{remainingLabel}</div>
        {/* PAS d'indication de rareForm — surprise à l'éclosion */}
      </div>
    </div>
  );
}
```

⚠️ Adapter à l'architecture existante (Context API, useGame, hooks personnalisés). Si `pushToast` a une autre API, l'adapter.

## Tâche 9 — Affichage genre + cooldown sur fiches Pokémon

Sur chaque fiche dans l'enclos, ajouter à côté du nom :

```tsx
<span className={`gender-icon gender-${entry.gender ?? 'none'}`}>
  {genderIcon(entry.gender)}
</span>
```

Et si en cooldown :

```tsx
{entry.breedCooldownUntil && entry.breedCooldownUntil > Date.now() && (
  <div className="breed-cooldown-badge">
    💤 Repos {formatRemainingTime(entry.breedCooldownUntil - Date.now())}
  </div>
)}
```

Avec une fonction utilitaire :
```typescript
function formatRemainingTime(ms: number): string {
  if (ms < 60_000) return '<1 min';
  if (ms < 3600_000) return `${Math.floor(ms / 60_000)} min`;
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  return m > 0 ? `${h}h${m}min` : `${h}h`;
}
```

## Tâche 10 — Styles CSS

Ajouter dans `app/globals.css` :

```css
/* Reproduction */
.reproduction-section {
  margin-top: 2rem;
  padding: 1rem;
  background: var(--bg-elevated);
  border-radius: 8px;
}

.reproduction-section.locked .locked-message {
  padding: 1rem;
  color: var(--text-muted);
  text-align: center;
  background: var(--bg-base);
  border-radius: 6px;
}

.breed-pair-selector {
  display: flex;
  align-items: end;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.parent-slot {
  flex: 1;
  min-width: 200px;
}

.parent-slot label {
  display: block;
  font-size: 0.85rem;
  color: var(--text-secondary);
  margin-bottom: 0.25rem;
}

.parent-slot select {
  width: 100%;
  padding: 0.5rem;
  border-radius: 4px;
  background: var(--bg-base);
  color: var(--text-primary);
  border: 1px solid var(--border-base);
}

.breed-separator {
  font-size: 1.5rem;
  color: var(--text-muted);
  padding-bottom: 0.5rem;
}

.breed-button {
  padding: 0.6rem 1.2rem;
  background: var(--accent-warm);
  color: var(--text-on-accent);
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.95rem;
}

.breed-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Œufs */
.eggs-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.eggs-list h3 {
  font-size: 0.95rem;
  color: var(--text-secondary);
  margin: 0.5rem 0;
}

.egg-card {
  display: flex;
  gap: 0.75rem;
  padding: 0.75rem;
  background: var(--bg-base);
  border-radius: 6px;
  border-left: 3px solid var(--accent-warm);
}

.egg-icon {
  font-size: 1.5rem;
}

.egg-info {
  flex: 1;
}

.egg-species {
  font-weight: 600;
  font-size: 0.95rem;
  margin-bottom: 0.25rem;
}

.egg-progress {
  height: 4px;
  background: var(--bg-elevated);
  border-radius: 2px;
  overflow: hidden;
  margin-bottom: 0.25rem;
}

.egg-progress-bar {
  height: 100%;
  background: var(--accent-warm);
  transition: width 1s linear;
}

.egg-remaining {
  font-size: 0.8rem;
  color: var(--text-muted);
}

/* Genre */
.gender-icon {
  display: inline-block;
  margin-left: 0.3rem;
  font-weight: bold;
}
.gender-male { color: #3b82f6; }
.gender-female { color: #ec4899; }
.gender-none { color: #9ca3af; }

/* Cooldown */
.breed-cooldown-badge {
  display: inline-block;
  font-size: 0.75rem;
  padding: 0.15rem 0.4rem;
  background: var(--bg-base);
  color: var(--text-muted);
  border-radius: 4px;
  margin-top: 0.25rem;
}

/* Forme rare */
.rare-form-badge {
  display: inline-block;
  margin-left: 0.3rem;
  font-size: 0.9rem;
}
```

⚠️ Adapter les noms de CSS variables (`--bg-elevated`, `--accent-warm`, etc.) à ceux existant dans le projet.

## Tâche 11 — Indicateur forme rare sur fiche

Sur chaque fiche Pokémon dans l'enclos, si `rareForm` est `true`, afficher une étoile à côté du nom :

```tsx
{entry.rareForm && <span className="rare-form-badge">✨</span>}
```

## Critères de validation

### 1. Build et typage
- `npm run build` passe avec 0 erreur TypeScript strict

### 2. Test migration
- Créer un dresseur de test avec un enclos peuplé (sauvegarde existante format ancien)
- Recharger le jeu : vérifier que chaque Pokémon a maintenant un `gender` attribué
- Les légendaires ont `gender = null`

### 3. Test compatibilité
- Capturer 2 Bulbizarre : vérifier qu'ils ont des genres aléatoires
- Si même genre : impossible de les reproduire
- Si genres opposés : reproduction OK

### 4. Test reproduction
- 2 Bulbizarre ♂/♀, bonheur 60% chacun
- Cliquer "Pondre un œuf"
- Vérifier :
  - Toast "🥚 Œuf de Bulbizarre créé !"
  - Œuf apparaît dans la liste
  - Les 2 parents ont `breedCooldownUntil = now + 2h`
  - Bouton "Pondre" désactivé tant qu'on n'a pas une autre paire

### 5. Test gating EL-2
- Désactiver EL-2 (mode dev)
- Vérifier que la section reproduction affiche "🔒 Reproduction non débloquée"
- Aucun moyen de pondre un œuf

### 6. Test EL-3 (incubation -50%)
- Sans EL-3 : créer un œuf, vérifier `hatchAt = now + 2h`
- Avec EL-3 : créer un œuf, vérifier `hatchAt = now + 1h`

### 7. Test EL-4 (forme rare)
- Activer EL-4
- Simuler 200 reproductions (mode dev avec timer accéléré)
- Vérifier que ~10 œufs (5% de 200) ont `rareForm = true`
- Tolérance : entre 4 et 18 (±2σ)

### 8. Test éclosion
- Activer un mode dev qui accélère le temps (ou modifier hatchAt manuellement)
- Au moment de l'éclosion, vérifier :
  - Toast "🥚 Œuf éclos : Bulbizarre" (avec "✨ Forme rare !" si applicable)
  - Nouveau Bulbizarre dans l'enclos
  - `bonheur = 80`
  - `gender` aléatoire
  - L'œuf est retiré de la liste

### 9. Test enclos plein
- Remplir l'enclos à 12/12
- Créer un œuf prêt à éclore (mode dev)
- Au tick : toast "🥚 Un œuf est prêt à éclore mais l'enclos est plein !"
- L'œuf est repoussé de 5 min
- Vendre 1 Pokémon
- Au prochain tick après 5 min : l'œuf éclot

### 10. Test légendaire stérile
- Mode dev : capturer un Mewtwo
- Vérifier `gender = null`, icône ⊘
- Le Mewtwo n'apparaît jamais dans le sélecteur de parents

### 11. Test bonheur insuffisant
- Bulbizarre ♂ bonheur 80%, Bulbizarre ♀ bonheur 30%
- Sélectionner les 2 : l'erreur "Bonheur insuffisant" doit s'afficher au clic

### 12. Test Nid douillet
- Avoir un Nid douillet dans l'enclos (crafté via recette existante)
- Créer un œuf : vérifier cooldown = 1h36 au lieu de 2h
- Sans Nid : cooldown = 2h

### 13. Test impact dropMultiplier
- Créer un Bulbizarre rareForm (mode dev)
- Le placer dans l'enclos avec bonheur 100%
- Comparer drops sur 1 minute simulée :
  - Sans rareForm : ~2 leaf par drop
  - Avec rareForm : ~3 leaf par drop (×1.5)

## Contraintes importantes

- **Préserver les sauvegardes existantes** : tout joueur doit pouvoir relancer son jeu sans crash. La migration de genre doit être idempotente.
- **EL-4 caché jusqu'à l'éclosion** : ne pas afficher `rareForm` dans la liste des œufs, uniquement à l'éclosion.
- **Typage strict** : aucun `any`, aucun `@ts-ignore`.
- **Performance** : `compatibleParents` doit être `useMemo` pour ne pas recalculer à chaque rerender.
- **UI mobile-friendly** : la section reproduction doit s'adapter aux petits écrans (flexbox déjà géré dans le CSS proposé).
- **Pas de modification de** : `lib/audio.ts`, `lib/music.ts`. Animations CSS uniquement si nécessaire.

## Livrables attendus

1. Liste des fichiers modifiés avec diffs résumés
2. Confirmation que `npm run build` passe
3. Résultats des 13 tests ci-dessus (capture d'écran ou résumé)
4. Démonstration du cycle complet :
   - Capturer 2 Bulbi de genres opposés
   - Les reproduire
   - Attendre l'éclosion (mode accéléré OK)
   - Vérifier que le bébé a bonheur 80%, gender aléatoire, dropMultiplier (rare ou normal)
5. Toute incohérence ou question rencontrée

Si tu rencontres une structure de données inattendue (ex: `ElevageEntry` a un format complètement différent), **arrête-toi et demande clarification** plutôt que de deviner.
