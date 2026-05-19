# Reproduction & Œufs — Pokénclos v2

Document complet du système de reproduction et d'éclosion d'œufs.

---

## 1. Décisions actées

| Aspect | Décision |
|--------|----------|
| Compatibilité | Même espèce uniquement (Bulbi × Bulbi → Bulbi) |
| Espèce de l'enfant | Toujours l'espèce des parents (déterministe) |
| Légendaires | Stériles (Artikodin, Électhor, Sulfura, Mewtwo, Mew) |
| Genre | ♂/♀ requis (paire compatible nécessaire) |
| Ratio genre | 50/50 pour tous les Pokémon non-légendaires |
| Cooldown | 2h par parent après ponte |
| Coût | Gratuit (seul le cooldown limite) |
| Limite œufs | Illimité (limité par le cooldown des parents) |
| Bonus enfant | Bonheur initial 80% + chance forme rare via EL-4 |
| UI | Section dans `/elevage` sous l'enclos |
| Incubation base | 2h (1h avec EL-3) |

---

## 2. Système de genre

### Attribution

À chaque capture, attribuer un genre aléatoire :

```typescript
type Gender = 'male' | 'female' | null;  // null = stérile

const LEGENDARY_IDS = [144, 145, 146, 150, 151];

function assignGender(pokemonId: number): Gender {
  if (LEGENDARY_IDS.includes(pokemonId)) return null;
  return Math.random() < 0.5 ? 'male' : 'female';
}
```

### Affichage

Sur chaque fiche Pokémon dans l'enclos, afficher l'icône à côté du nom :
- ♂ (bleu, `#3b82f6`) pour les mâles
- ♀ (rose, `#ec4899`) pour les femelles
- ⊘ (gris, `#9ca3af`) pour les stériles

### Migration des Pokémon existants

Les Pokémon déjà dans l'enclos d'un joueur n'ont pas de genre. À la première lecture après mise à jour :

```typescript
function migrateElevageWithGender(entries: ElevageEntry[]): ElevageEntry[] {
  return entries.map(entry => {
    if (entry.gender !== undefined) return entry;  // déjà migré
    return { ...entry, gender: assignGender(entry.id) };
  });
}
```

---

## 3. Compatibilité de reproduction

### Règles

Deux Pokémon sont compatibles si **TOUTES** ces conditions sont vraies :
1. Même `id` (espèce identique)
2. Genres opposés (un ♂ + une ♀)
3. Ni l'un ni l'autre n'est légendaire (gender !== null)
4. Ni l'un ni l'autre n'est en cooldown
5. Tous deux ont **santé > 0**
6. Tous deux ont **bonheur ≥ 50%** (sinon refusent)

### Fonction utilitaire

```typescript
function canBreed(
  a: ElevageEntry,
  b: ElevageEntry,
  now: number = Date.now()
): { ok: boolean; reason?: string } {
  if (a.id !== b.id) return { ok: false, reason: 'Espèces différentes' };
  if (a.gender === null || b.gender === null) return { ok: false, reason: 'Pokémon stérile' };
  if (a.gender === b.gender) return { ok: false, reason: 'Genres identiques' };
  if (a.sante === 0 || b.sante === 0) return { ok: false, reason: 'Pokémon malade' };
  if (a.bonheur < 50 || b.bonheur < 50) return { ok: false, reason: 'Bonheur insuffisant (50% min)' };
  if (a.breedCooldownUntil && a.breedCooldownUntil > now) return { ok: false, reason: `${a.label} en repos` };
  if (b.breedCooldownUntil && b.breedCooldownUntil > now) return { ok: false, reason: `${b.label} en repos` };
  return { ok: true };
}
```

---

## 4. Lancement d'une reproduction

### Workflow

1. Le joueur sélectionne deux Pokémon compatibles dans la section reproduction
2. Clic sur "Pondre un œuf"
3. Validation par `canBreed()`
4. Si OK :
   - Un œuf est créé avec `hatchAt = Date.now() + HATCH_DURATION_MS`
   - Les deux parents reçoivent `breedCooldownUntil = Date.now() + BREED_COOLDOWN_MS`
   - L'œuf est ajouté à la liste des œufs actifs
   - Toast : "🥚 Œuf de [Espèce] créé !"

### Constantes

```typescript
export const BREED_COOLDOWN_MS = 2 * 60 * 60 * 1000;  // 2h
export const HATCH_DURATION_MS = 2 * 60 * 60 * 1000;  // 2h base, 1h avec EL-3
export const HATCH_DURATION_EL3_MS = 1 * 60 * 60 * 1000;
```

### Effet du Nid douillet (CR-3)

L'objet "Nid douillet" (déjà existant) **réduit de 20%** le cooldown de reproduction si actif dans l'enclos :

```typescript
function getBreedCooldown(hasNid: boolean): number {
  return hasNid ? BREED_COOLDOWN_MS * 0.8 : BREED_COOLDOWN_MS;
}
```

→ Avec Nid douillet : 1h36 au lieu de 2h.

---

## 5. Structure de données

### Extension d'ElevageEntry

```typescript
interface ElevageEntry {
  // ... champs existants
  gender: Gender;                 // 'male' | 'female' | null
  breedCooldownUntil?: number;    // timestamp ms, undefined si pas en cooldown
  rareForm?: boolean;             // hérité de l'œuf si EL-4 a procé
  dropMultiplier?: number;        // 1.5 si rareForm, 1.0 sinon
}
```

### Nouvelle structure : Egg

```typescript
interface Egg {
  id: string;                    // uuid unique
  speciesId: number;              // id du Pokémon Pokédex
  createdAt: number;              // timestamp ms
  hatchAt: number;                // timestamp ms (createdAt + HATCH_DURATION)
  parentIds: [string, string];   // IDs des entrées parents (pour traçabilité)
  rareForm: boolean;              // déterminé à la création si EL-4 actif
}
```

### État global

Ajouter aux données persistées :

```typescript
interface GameState {
  // ... champs existants
  eggs: Egg[];
}
```

Persister dans `pk:eggs` (JSON array sérialisé).

---

## 6. Création d'un œuf

```typescript
function createEgg(parentA: ElevageEntry, parentB: ElevageEntry): Egg {
  const now = Date.now();
  const techEL3Active = getTechState('EL-3') === 'on';
  const hatchDuration = techEL3Active ? HATCH_DURATION_EL3_MS : HATCH_DURATION_MS;

  const techEL4Active = getTechState('EL-4') === 'on';
  const isRare = techEL4Active && Math.random() < 0.05;

  return {
    id: generateUuid(),
    speciesId: parentA.id,  // ou parentB.id, identique
    createdAt: now,
    hatchAt: now + hatchDuration,
    parentIds: [parentA.entryId, parentB.entryId],
    rareForm: isRare,
  };
}
```

⚠️ Note : `parentA.entryId` est l'ID unique de l'entrée dans l'enclos (pas l'ID Pokédex). Adapter selon la structure existante.

---

## 7. Éclosion

### Logique d'éclosion (dans le ticker)

À chaque tick du ticker principal, vérifier les œufs prêts à éclore :

```typescript
function tickEggs(state: GameState): void {
  const now = Date.now();
  const toHatch = state.eggs.filter(egg => egg.hatchAt <= now);
  if (toHatch.length === 0) return;

  for (const egg of toHatch) {
    hatchEgg(egg, state);
  }

  state.eggs = state.eggs.filter(egg => egg.hatchAt > now);
}

function hatchEgg(egg: Egg, state: GameState): void {
  // Vérifier place dans l'enclos
  if (state.elevage.length >= getPenCapacity(state.penExtensions)) {
    pushToast(`Un œuf est prêt à éclore mais l'enclos est plein !`, { type: 'warning' });
    // L'œuf reste en attente — soit on le bloque, soit on étend hatchAt de 5min pour réessayer
    egg.hatchAt = Date.now() + 5 * 60 * 1000;
    return;
  }

  // Création de la nouvelle entrée d'enclos
  const newEntry: ElevageEntry = {
    entryId: generateUuid(),
    id: egg.speciesId,
    label: POKEDEX.find(p => p.id === egg.speciesId)!.label,
    gender: assignGender(egg.speciesId),
    bonheur: 80,        // ← bonus reproduction : bonheur initial 80%
    faim: 100,
    soif: 100,
    sante: 100,
    rareForm: egg.rareForm,
    dropMultiplier: egg.rareForm ? 1.5 : 1.0,
    drop: { t: getBaseDropTime(POKEDEX.find(p => p.id === egg.speciesId)!.rarity) },
    addedAt: Date.now(),
  };

  state.elevage.push(newEntry);

  // Mettre à jour le Pokédex
  state.capturedSpecies.add(egg.speciesId);

  // Toast et notification
  const rareLabel = egg.rareForm ? ' ✨ (forme rare !)' : '';
  pushToast(`🥚 Œuf éclos : ${newEntry.label}${rareLabel}`, { type: 'success' });
}
```

### Cas de l'enclos plein

Si l'enclos est plein au moment de l'éclosion, l'œuf **n'éclot pas** : il attend 5 minutes et retente. Le joueur a le temps de faire de la place (vendre un Pokémon).

Une alternative serait de **forcer l'éclosion** et garder le Pokémon en "réserve" (inventaire spécial), mais ça complique la structure. Pour simplifier, on reste sur l'attente.

---

## 8. UI dans `/elevage`

### Section reproduction (sous l'enclos)

```tsx
<section className="reproduction-section">
  <h2>Reproduction</h2>

  {!isEL2Unlocked && (
    <div className="locked-message">
      🔒 Reproduction non débloquée — Débloquez la tech EL-2 (Couvée)
    </div>
  )}

  {isEL2Unlocked && (
    <>
      {/* Sélection de la paire */}
      <div className="breed-pair-selector">
        <div className="parent-slot">
          <label>Parent 1</label>
          <select value={parentAId} onChange={...}>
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
          <select value={parentBId} onChange={...}>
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

      {breedError && <div className="breed-error">{breedError}</div>}

      {/* Liste des œufs en cours */}
      {eggs.length > 0 && (
        <div className="eggs-list">
          <h3>Œufs en incubation ({eggs.length})</h3>
          {eggs.map(egg => (
            <EggCard key={egg.id} egg={egg} />
          ))}
        </div>
      )}
    </>
  )}
</section>
```

### Composant EggCard

```tsx
function EggCard({ egg }: { egg: Egg }) {
  const species = POKEDEX.find(p => p.id === egg.speciesId);
  const now = Date.now();
  const remaining = Math.max(0, egg.hatchAt - now);
  const progress = 1 - remaining / (egg.hatchAt - egg.createdAt);

  const remainingLabel = remaining < 60_000
    ? 'Éclosion imminente...'
    : `${Math.floor(remaining / 60_000)} min restantes`;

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
        {egg.rareForm && (
          <div className="egg-rare-hint">✨ Forme rare détectée</div>
        )}
      </div>
    </div>
  );
}
```

⚠️ Note : si on veut **cacher** le rareForm jusqu'à l'éclosion pour la surprise, ne pas afficher la mention. Choix de design. Je propose de la **cacher** pour préserver la surprise.

### Logique des partenaires compatibles

```typescript
// Calculer la liste des partenaires compatibles pour parentA
const compatibleParents = useMemo(() => {
  if (!parentA) return [];
  return elevage.filter(p => {
    if (p.entryId === parentA.entryId) return false;  // pas soi-même
    return canBreed(parentA, p).ok;
  });
}, [parentA, elevage]);
```

### Indicateur de cooldown sur les fiches

Sur chaque fiche Pokémon dans l'enclos, si `breedCooldownUntil > Date.now()`, afficher un badge :

```tsx
{entry.breedCooldownUntil && entry.breedCooldownUntil > now && (
  <div className="breed-cooldown-badge">
    💤 Repos {formatTime(entry.breedCooldownUntil - now)}
  </div>
)}
```

---

## 9. Tests de cohérence

### Test 1 : Reproduction simple

**Setup** : 2 Bulbizarre dans l'enclos, l'un ♂ et l'autre ♀, EL-2 débloquée, EL-3 non.

**Actions** :
1. Sélectionner les 2 → "Pondre un œuf"
2. Vérifier que l'œuf apparaît avec `hatchAt = now + 2h`
3. Vérifier que les 2 parents ont `breedCooldownUntil = now + 2h`

**Résultat attendu** : Toast "🥚 Œuf de Bulbizarre créé !", œuf visible dans la liste.

### Test 2 : Incompatibilité genre

**Setup** : 2 Bulbizarre ♂ dans l'enclos.

**Actions** :
- Tenter sélection → l'un est désactivé dans le sélecteur du Parent 2.
- Si bouton activé : message "Genres identiques".

### Test 3 : Cooldown actif

**Setup** : 2 Bulbi ♂/♀ ayant déjà reproduit il y a 1h.

**Actions** :
- Tenter de re-reproduire → bouton désactivé.
- Message : "Bulbizarre en repos (1h restantes)".

### Test 4 : Éclosion normale

**Setup** : Œuf créé il y a 2h, enclos avec 1 place libre.

**Actions** :
- Au tick, l'œuf doit éclore.
- Nouveau Bulbizarre dans l'enclos, bonheur = 80%.

**Résultat attendu** : Toast "🥚 Œuf éclos : Bulbizarre".

### Test 5 : EL-3 active

**Setup** : EL-3 débloquée, 2 Pokémon compatibles.

**Actions** :
- Créer un œuf → vérifier `hatchAt = now + 1h` (pas 2h).

### Test 6 : EL-4 forme rare

**Setup** : EL-4 active, créer 1000 œufs (simulation).

**Résultat attendu** : environ 50 œufs ont `rareForm = true` (±2σ → entre 30 et 80).

À l'éclosion d'un œuf rare :
- `dropMultiplier` = 1.5 sur l'entrée enclos
- Badge ✨ visible

### Test 7 : Enclos plein

**Setup** : Enclos à 12/12, œuf prêt à éclore.

**Actions** :
- Au tick, toast d'avertissement.
- Œuf reste, `hatchAt` repoussé de 5 min.
- Vendre 1 Pokémon → à la prochaine vérification, œuf éclot.

### Test 8 : Légendaire stérile

**Setup** : Capturer un Mewtwo (mode dev).

**Actions** :
- Vérifier dans la liste des partenaires : Mewtwo n'apparaît jamais comme parent éligible.
- Sa fiche affiche l'icône ⊘.

### Test 9 : Bonheur insuffisant

**Setup** : Bulbi ♂ bonheur 80%, Bulbi ♀ bonheur 30%.

**Actions** :
- Tenter de reproduire → erreur "Bonheur insuffisant (50% min)".

### Test 10 : Nid douillet actif

**Setup** : Avoir crafté un Nid douillet et l'avoir placé dans l'enclos. Reproduire.

**Résultat** : cooldown = 1h36 au lieu de 2h.

---

## 10. Récapitulatif des constantes

```typescript
// Reproduction
export const BREED_COOLDOWN_MS = 2 * 60 * 60 * 1000;       // 2h
export const BREED_COOLDOWN_NID_MS = 1.6 * 60 * 60 * 1000; // 1h36 avec Nid douillet
export const BREED_MIN_HAPPINESS = 50;                      // bonheur min pour reproduire
export const BREED_CHILD_HAPPINESS = 80;                    // bonheur initial de l'enfant

// Éclosion
export const HATCH_DURATION_MS = 2 * 60 * 60 * 1000;       // 2h base
export const HATCH_DURATION_EL3_MS = 1 * 60 * 60 * 1000;   // 1h avec EL-3
export const HATCH_RETRY_DELAY_MS = 5 * 60 * 1000;         // 5min si enclos plein

// EL-4 forme rare
export const RARE_FORM_PROBABILITY = 0.05;                  // 5%
export const RARE_FORM_DROP_MULTIPLIER = 1.5;               // ×1.5 sur drops

// Genres
export const LEGENDARY_IDS = [144, 145, 146, 150, 151];
```

---

## 11. Récapitulatif des changements

### Nouveau
- ✅ Système de genre (♂/♀) attribué à la capture
- ✅ Légendaires stériles (gender = null)
- ✅ Compatibilité de reproduction : même espèce + genres opposés
- ✅ Bonheur initial 80% pour les enfants nés d'œuf
- ✅ Cooldown 2h par parent (1h36 avec Nid douillet)
- ✅ Gestion enclos plein à l'éclosion (retry 5min)
- ✅ Section reproduction dans `/elevage` sous l'enclos
- ✅ Tracking via interface `Egg` séparée

### Modifié
- 🔧 Interface `ElevageEntry` étendue (gender, breedCooldownUntil, rareForm, dropMultiplier)
- 🔧 Migration des sauvegardes existantes (attribuer genre rétroactif)
- 🔧 Logique d'éclosion utilise désormais EL-3 et EL-4 actifs

### Conservé
- HATCH_DURATION 2h base (existant)
- Nid douillet -20% cooldown (recette CR-3 existante)
- EL-2 gating de la reproduction
- EL-3 réduction durée éclosion (effet -50% au lieu de -25% mentionné précédemment dans tech_nodes_reference.md)
- EL-4 chance forme rare 5%

---

## 12. Points de vigilance

### Économie du système
Avec **2h de cooldown** + **2h d'incubation** = cycle complet ~4h par couple. Un joueur avec 2 paires (4 Pokémon) peut produire **~12 œufs par jour de jeu (24h)**. Cohérent avec un rythme idle.

### Goulot des paires
Pour reproduire une espèce, il faut **2 instances de cette espèce** (et de genres opposés). Avec un drop rate de 50/50 sur le genre, statistiquement il faut **~4 captures** d'une espèce pour avoir une paire viable.

→ Pour les Pokémon **rares** (capture 3 par session), avoir une paire prend ~1h. Pour les **legendaires stériles**, impossible. Pour les **very_rare** (Léviator, Ronflex), c'est un investissement de plusieurs sessions.

### Forme rare et stratégie
EL-4 à 5% = grind acceptable. Pour viser une forme rare spécifique :
- Espérance : 20 œufs pour 1 rare
- 20 œufs = 40h de jeu en moyenne (2 paires en parallèle)

→ Endgame véritable pour les completionnistes "shiny hunt".

### Place dans l'enclos
Avec 42 places max et la pression de Pokédex complet, le joueur doit jongler. La reproduction crée une **nouvelle tension** : faire la place pour les bébés.

→ Cela donne du sens à la **vente** (rappel : vente = XP, déjà acté).
