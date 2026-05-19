# Pokénclos — Prompt de correction V6 pour Claude Code

Tu travailles sur **Pokénclos**, un jeu web idle Next.js 16 / TypeScript / React Context.
L'état du projet est la **V5 intégrée** (build ✅, 151 Pokémon, 10 biomes, systèmes gameplay complets).
Tu vas corriger les bugs et implémenter les nouvelles mécaniques issues du retour de test V6.

**Règles générales :**
- Lire le fichier concerné AVANT de le modifier
- Ne pas introduire de nouvelles dépendances npm
- Conserver les tokens CSS existants (variables dans `app/globals.css`)
- `npx tsc --noEmit` doit passer sans erreur à la fin de chaque phase
- Mettre à jour `CLAUDE.md` après chaque phase

---

## PHASE 1 — CRITIQUES 🔴 (persistence et démarrage)

### V6-01 · Persistance localStorage cassée — rien ne se recharge au retour
**Fichier :** `lib/game-context.tsx`

Le joueur perd toutes ses données en quittant et revenant. Vérifier chaque état persisté :

1. Identifier tous les `localStorage.setItem` et `localStorage.getItem` dans le GameProvider
2. S'assurer que CHAQUE état persisté (`trainer`, `elevage`, `inventory`, `techState`, `techPoints`, `penExtensions`, `biomeTrust`, `dexFound`, `trapBait`, `eggs`) est bien rechargé depuis localStorage à l'initialisation
3. Pour `dexFound`, attention : il contient des `Set` — sérialiser en tableau, désérialiser en `new Set(arr)` :
```ts
// Sérialisation
localStorage.setItem('pk:dexFound', JSON.stringify(
  Object.fromEntries(Object.entries(dexFound).map(([k, v]) => [k, [...v]]))
))
// Désérialisation
const raw = JSON.parse(localStorage.getItem('pk:dexFound') || '{}')
dexFound = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, new Set(v as number[])]))
```
4. Tester : créer un dresseur, capturer un Pokémon, fermer et rouvrir — tout doit être conservé

---

### V6-02 · Toujours proposer "Continuer" ou "Nouvelle aventure" au démarrage
**Fichier :** `app/page.tsx`

La page `/` doit distinguer deux cas :
- **Pas de trainer en localStorage** → afficher uniquement le formulaire de création (nom + starter)
- **Trainer existant en localStorage** → afficher la carte WelcomeBack avec DEUX boutons :
  - "Continuer l'aventure" → `router.push('/biomes')`
  - "Recommencer une aventure" → afficher une modale de confirmation ("Toutes tes données seront effacées. Confirmer ?"), puis appeler `resetGame()` puis afficher le formulaire de création

```tsx
const hasSave = typeof window !== 'undefined' && !!localStorage.getItem('pk:trainer')

// Si hasSave : WelcomeBack avec les deux boutons
// Sinon : formulaire de création directement
```

---

### V6-03 · `resetGame()` doit tout effacer avant de recommencer
**Fichier :** `lib/game-context.tsx`

```ts
function resetGame() {
  const keys = [
    'pk:trainer', 'pk:elevage', 'pk:inventory', 'pk:techState',
    'pk:techPoints', 'pk:penExtensions', 'pk:biomeTrust', 'pk:dexFound',
    'pk:trapBait', 'pk:eggs', 'pk:soldIds', 'pk:lastLoginDate', 'pk:loginStreak'
  ]
  keys.forEach(k => localStorage.removeItem(k))
  // Réinitialiser tous les états React à leurs valeurs initiales
  setTrainer(null)
  setElevage([])
  setInventory(INITIAL_INVENTORY)
  setTechState(INITIAL_TECH_STATE)
  setTechPoints(0)
  setPenExtensions(0)
  setBiomeTrust(INITIAL_TRUST)
  setDexFound({})
  setTrapBait(null)
  setEggs([])
}
```

---

## PHASE 2 — MAJEURS 🟠 (mécaniques gameplay)

### V6-04 · Récompense de connexion journalière
**Fichier :** `lib/game-context.tsx` + `app/page.tsx`

Ajouter un système de streak journalier :

```ts
// Dans le GameProvider state :
lastLoginDate: string | null   // format ISO date 'YYYY-MM-DD'
loginStreak: number            // jours consécutifs

// Dans login() — après avoir setTrainer :
const today = new Date().toISOString().slice(0, 10)
const last = localStorage.getItem('pk:lastLoginDate')
const streak = parseInt(localStorage.getItem('pk:loginStreak') || '0')

const isNewDay = last !== today
const isContinuing = last === new Date(Date.now() - 86400_000).toISOString().slice(0, 10)

if (isNewDay) {
  const newStreak = isContinuing ? Math.min(streak + 1, 7) : 1
  localStorage.setItem('pk:lastLoginDate', today)
  localStorage.setItem('pk:loginStreak', String(newStreak))
  applyDailyReward(newStreak)
}
```

Récompenses par jour de streak :
```ts
const DAILY_REWARDS: Record<number, { stone: number; oran: number; ball?: { id: string; qty: number } }> = {
  1: { stone: 2,  oran: 2  },
  2: { stone: 4,  oran: 4  },
  3: { stone: 6,  oran: 6  },
  4: { stone: 8,  oran: 8  },
  5: { stone: 10, oran: 10 },
  6: { stone: 10, oran: 10, ball: { id: 'superball', qty: 1 } },
  7: { stone: 20, oran: 20, ball: { id: 'hyperball', qty: 1 } },
}

function applyDailyReward(day: number) {
  const reward = DAILY_REWARDS[day] ?? DAILY_REWARDS[7]
  addRes('stone', reward.stone)
  addRes('oran',  reward.oran)
  if (reward.ball) addBall(reward.ball.id as BallId, reward.ball.qty)
}
```

Afficher dans la page WelcomeBack : "Récompense J{streak} — 🪨×{n} + 🫐×{n} [+ ball]" en carte dorée.

---

### V6-05 · Formule bonheur : minimum entre faim et soif
**Fichier :** `lib/game-context.tsx`

Remplacer la formule de bonheur actuelle par :

```ts
// Le bonheur d'un Pokémon = le % le plus faible entre eau et nourriture
// Formule de décroissance :
// - si faim = 0 OU soif = 0 → bonheur décroît au double du taux normal
// - si faim = 0 ET soif = 0 → bonheur décroît au triple du taux normal
// - sinon → bonheur = min(faim, soif) (cible, pas valeur instantanée)

// Dans le ticker (setInterval 1000ms) :
const happinessTarget = Math.min(e.faim, e.soif)
const happinessDecay = e.faim <= 0 && e.soif <= 0
  ? DECAY_PER_SECOND.bonheur * 3
  : (e.faim <= 0 || e.soif <= 0)
    ? DECAY_PER_SECOND.bonheur * 2
    : DECAY_PER_SECOND.bonheur

const newBonheur = e.bonheur > happinessTarget
  ? Math.max(happinessTarget, e.bonheur - happinessDecay)
  : Math.min(happinessTarget, e.bonheur + happinessDecay * 0.5)  // remonte plus doucement
```

---

### V6-06 · Bloquer nourrir/abreuver si jauge > 95%
**Fichier :** `lib/game-context.tsx` + `app/elevage/page.tsx`

```ts
// Dans feedOne(idx) :
function feedOne(idx: number) {
  if (elevage[idx].faim >= 0.95) return  // déjà presque plein
  // ... logique existante ...
}

// Dans waterOne(idx) :
function waterOne(idx: number) {
  if (elevage[idx].soif >= 0.95) return
  // ... logique existante ...
}

// Dans feedAll() : filter(e => e.faim < 0.95)
// Dans waterAll() : filter(e => e.soif < 0.95)
```

Dans l'UI élevage, désactiver les boutons "Nourrir" / "Abreuver" si jauge ≥ 95% et afficher `opacity: 0.4` + `cursor: 'not-allowed'`.

---

### V6-07 · Quantité de ressources droppée proportionnelle à la rareté
**Fichier :** `lib/game-context.tsx` (drop ticker)

Plus un Pokémon est rare et difficile à capturer, plus son drop doit être important :

```ts
function dropQuantity(captureRate: number): number {
  if (captureRate <= 3)   return 5   // légendaire
  if (captureRate <= 9)   return 4   // très rare
  if (captureRate <= 45)  return 3   // rare
  if (captureRate <= 99)  return 2   // peu commun
  if (captureRate <= 199) return 1   // commun
  return 1                            // très commun
}

// Dans le drop ticker, au lieu de toujours addRes(id, 1) :
addRes(dropResourceId, dropQuantity(pokemon.captureRate))
```

---

### V6-08 · Le starter ne meurt jamais, mais pénalité si santé = 0
**Fichier :** `lib/game-context.tsx` (ticker de santé)

```ts
// Dans le ticker, pour les Pokémon dont sante <= 0 :
setElevage(prev => prev.filter(e => {
  if (e.sante > 0) return true
  if (e.isStarter) return true  // le starter ne disparaît jamais
  return false  // les autres disparaissent
}).map(e => ({
  ...e,
  // Pour le starter avec sante = 0 : temps de drop multiplié par 10
  // On peut stocker un flag ou calculer à la volée dans le ticker de drop
})))

// Dans le ticker de drop, avant de traiter un drop :
const isStarterDead = e.isStarter && e.sante <= 0
const dropDelay = isStarterDead
  ? nextDropDelay(e.bonheur) * 10
  : nextDropDelay(e.bonheur)
```

---

### V6-09 · XP gagnée en craftant
**Fichier :** `lib/game-context.tsx` — fonction `craft()`

```ts
function craftXP(recipe: Recipe): number {
  // XP selon la complexité de la recette (nombre d'ingrédients × coût total)
  const totalIngredients = recipe.ingredients.reduce((sum, i) => sum + i.qty, 0)
  return Math.max(1, Math.floor(totalIngredients * 0.5))
}

// Dans craft() en cas de succès :
gainXP(craftXP(recipe))
// Afficher un toast "+{n} XP" discret
```

---

### V6-10 · Afficher l'XP manquante avant le prochain niveau
**Fichier :** `components/shell.tsx` + partout où la barre XP est affichée

```ts
// Formule du niveau (déjà en place normalement) :
const xpToNext = trainer.level * 100

// Affichage :
// Barre XP + texte : "{trainer.xp} / {xpToNext} XP — encore {xpToNext - trainer.xp} XP"
// Ou plus compact : "Niv.{level} — {xpToNext - trainer.xp} XP avant niv.{level+1}"
```

---

### V6-11 · Tech "Biome +1" et "Biome +2" débloquent réellement des biomes
**Fichier :** `lib/data.ts` + `app/biomes/page.tsx` + `app/tech/page.tsx`

Renommer et reconfigurer les nœuds EX-1 et EX-4 pour qu'ils débloquent des biomes spécifiques (au lieu d'un "slot d'exploration") :

```ts
// Dans TECH_NODES — modifier EX-1 et EX-4 :
{ id:'EX-1', branch:'exploration', cost:1,
  label:'Caverne de Mica',
  requires:[],
  effect:'Débloque l\'accès à la Caverne de Mica (biome Roche/Sol).',
  unlocksbiome: 'cave' },

{ id:'EX-4', branch:'exploration', cost:4,
  label:'Marécage Brumeux',
  requires:['EX-2','EX-3'],
  effect:'Débloque l\'accès au Marécage Brumeux (biome Eau/Poison).',
  unlocksbiome: 'swamp' },
```

Ajouter `unlocksbiome?: string` au type `TechNode` dans `lib/data.ts`.

Dans `app/biomes/page.tsx`, un biome est accessible si :
```ts
const isUnlocked = (biome: Biome): boolean => {
  if (biome.unlockLevel === 0) return true  // forest + prairie toujours accessibles
  // Vérifier si un nœud tech avec unlocksbiome === biome.id est 'on'
  const techUnlock = TECH_NODES.find(n => n.unlocksbiome === biome.id)
  if (techUnlock) return getTechState(techUnlock.id) === 'on'
  // Sinon fallback sur le niveau du trainer
  return trainer.level >= biome.unlockLevel
}
```

Mettre `unlockLevel: 0` sur cave et swamp (le déblocage passe désormais par les techs EX-1 et EX-4).

---

### V6-12 · Échange de Pokémon quand l'enclos est plein
**Fichier :** `app/biomes/[slug]/capture/page.tsx` + `lib/game-context.tsx`

Quand `addToElevage()` retourne `false` (enclos plein), au lieu de simplement afficher "Enclos plein", afficher un overlay d'échange :

```tsx
// État local :
const [swapMode, setSwapMode] = useState(false)
const [swapCandidate, setSwapCandidate] = useState<number | null>(null) // index dans elevage

// Si addToElevage() retourne false :
setSwapMode(true)

// Dans l'overlay de swap :
// - Titre : "Enclos plein — Échanger avec ?"
// - Grille des Pokémon en élevage (sauf starter) avec leur sprite, nom, santé
// - Clic sur un Pokémon = setSwapCandidate(index)
// - Bouton "Confirmer l'échange" → appeler swapPokemon(swapCandidate, newPokemonId)
// - Bouton "Relâcher [nom capturé]" → fermer l'overlay sans rien faire
// - Bouton "Annuler" → fermer l'overlay

// Dans le GameProvider, créer swapPokemon(releaseIdx, newEntry) :
function swapPokemon(releaseIdx: number, newEntry: ElevageEntry) {
  if (elevage[releaseIdx]?.isStarter) return  // ne jamais échanger le starter
  setElevage(prev => {
    const next = [...prev]
    next.splice(releaseIdx, 1, newEntry)
    return next
  })
}
```

---

## PHASE 3 — CORRECTIONS SPRITES ET BIOMES 🟡

### V6-13 · Sprites dans le biome : JAMAIS en ombre, toujours visibles
**Fichier :** `app/biomes/[slug]/page.tsx`

Les Pokémon qui apparaissent dans le champ du biome doivent toujours être affichés en sprite normal (couleur). La silhouette ne s'applique qu'au **codex du biome** (liste des espèces connues) pour les espèces pas encore capturées.

```tsx
// Dans le rendu des spawns (les entités qui se promènent dans le biome) :
// TOUJOURS filter: 'none' — pas de brightness(0)
<PokeSprite id={spawn.id} size={48} style={{ filter: 'none' }} />

// Dans le codex du biome (liste dex) :
// filter: 'brightness(0)' uniquement si l'espèce n'a JAMAIS été capturée
const everCaptured = getCapturedSpecies().has(spawn.id)
<PokeSprite id={spawn.id} size={32} style={{ filter: everCaptured ? 'none' : 'brightness(0)' }} />
```

La fonction `getCapturedSpecies()` doit retourner un `Set<number>` des IDs de Pokémon dans l'élevage + vendus (déjà implémenté en V5 — vérifier qu'elle est bien utilisée ici).

---

### V6-14 · Spawns biome changent à chaque entrée (randomisation)
**Fichier :** `app/biomes/[slug]/page.tsx`

```ts
// Dans seedSpawns(), s'assurer que les positions ET le choix des Pokémon sont randomisés
// à chaque appel — ne pas utiliser de graine fixe basée sur le biome ID

function seedSpawns(dex: number[], discovered: Set<number>): Spawn[] {
  // Mélanger le dex de façon aléatoire à chaque appel
  const shuffled = [...dex].sort(() => Math.random() - 0.5)
  // Prendre les 4-6 premiers
  const count = 4 + Math.floor(Math.random() * 3)
  return shuffled.slice(0, count).map(id => ({
    id,
    pos: placeWithoutOverlap(/* positions existantes */),
  }))
}

// Re-seed à chaque fois que le joueur entre dans le biome :
// Le useEffect qui appelle seedSpawns ne doit PAS avoir de dépendances qui caches le re-render
// S'assurer que seedSpawns est appelé à chaque montage du composant (pas mis en cache)
```

---

### V6-15 · Spawns disparaissent après capture et sont remplacés
**Fichier :** `app/biomes/[slug]/page.tsx`

Quand le joueur capture un Pokémon depuis l'écran de capture et revient au biome :
1. Le spawn capturé doit avoir disparu
2. Un nouveau Pokémon aléatoire doit apparaître à la place (après un délai de ~10s)

```ts
// Dans le biome, écouter un paramètre de retour depuis l'écran capture :
// ex: router retourne avec ?captured=ID
const searchParams = useSearchParams()
const justCaptured = searchParams.get('captured')

useEffect(() => {
  if (!justCaptured) return
  // Retirer le spawn capturé
  setSpawns(prev => prev.filter(s => s.id !== Number(justCaptured)))
  // Après 10s, ajouter un nouveau spawn aléatoire
  const timer = setTimeout(() => {
    const remaining = spawns.map(s => s.id)
    const candidates = b.dex.filter(id => !remaining.includes(id))
    if (candidates.length > 0) {
      const newId = candidates[Math.floor(Math.random() * candidates.length)]
      setSpawns(prev => [...prev, { id: newId, pos: placeWithoutOverlap(prev.map(s => s.pos)) }])
    }
  }, 10_000)
  return () => clearTimeout(timer)
}, [justCaptured])
```

---

## PHASE 4 — UX ET VISUELS 🎨

### V6-16 · Toast / animation de level-up
**Fichier :** `lib/game-context.tsx` + `components/shell.tsx` (ou composant Toast global)

Un toast de niveau doit apparaître bas-droite lors d'un level-up :

```tsx
// Dans le GameProvider, exposer un état toast :
const [levelUpToast, setLevelUpToast] = useState<number | null>(null) // niveau atteint

// Dans gainXP(), au level-up :
setLevelUpToast(newLevel)
setTimeout(() => setLevelUpToast(null), 2500)

// Dans le Shell ou le layout global, afficher :
{levelUpToast && (
  <div className="fadein" style={{
    position: 'fixed', bottom: 24, right: 24,
    background: 'var(--accent)', color: '#fff',
    padding: '12px 20px', borderRadius: 12,
    fontWeight: 600, fontSize: 15, zIndex: 999,
    boxShadow: '0 4px 20px rgba(0,0,0,0.2)'
  }}>
    ⬆️ Niveau {levelUpToast} atteint !
  </div>
)}
```

---

### V6-17 · Supprimer toute notion de "piège" dans les crafts
**Fichier :** `lib/data.ts` + `app/craft/page.tsx`

Retirer les recettes de catégorie `'trap'` de `RECIPES` :
- `trap_basic`, `trap_strong`, `trap_spec`

Dans `app/craft/page.tsx`, retirer l'onglet ou la catégorie "Pièges" si elle existe.

Les appâts (`bait_*`) restent — c'est la mécanique principale du biome.

---

### V6-18 · Barre XP dans le Shell avec progression visible
**Fichier :** `components/shell.tsx`

```tsx
const xpToNext = trainer.level * 100
const xpPct = Math.round((trainer.xp / xpToNext) * 100)

// Sous le nom du dresseur, afficher :
<div style={{ fontSize: 11, color: 'var(--ink3)' }}>
  Niv.{trainer.level} — {xpToNext - trainer.xp} XP avant le niveau suivant
</div>
<div style={{ height: 4, background: 'var(--line2)', borderRadius: 2, marginTop: 4 }}>
  <div style={{ width: `${xpPct}%`, height: '100%', background: 'var(--accent)', borderRadius: 2, transition: 'width 0.3s' }} />
</div>
```

---

## RÉCAPITULATIF

| # | Item | Fichiers principaux | Priorité |
|---|------|---------------------|----------|
| V6-01 | Persistance localStorage | `game-context.tsx` | 🔴 |
| V6-02 | Continuer / Nouvelle aventure | `app/page.tsx` | 🔴 |
| V6-03 | resetGame() complet | `game-context.tsx` | 🔴 |
| V6-04 | Récompense connexion journalière | `game-context.tsx`, `page.tsx` | 🟠 |
| V6-05 | Formule bonheur min(faim, soif) | `game-context.tsx` | 🟠 |
| V6-06 | Bloquer nourrir/abreuver > 95% | `game-context.tsx`, `elevage/page.tsx` | 🟠 |
| V6-07 | Quantité drop proportionnelle à la rareté | `game-context.tsx` | 🟠 |
| V6-08 | Starter immortel, pénalité drop si sante=0 | `game-context.tsx` | 🟠 |
| V6-09 | XP gagnée au craft | `game-context.tsx` | 🟠 |
| V6-10 | Afficher XP manquante | `shell.tsx` | 🟠 |
| V6-11 | Tech "Biome +1/+2" débloquent des biomes | `data.ts`, `biomes/page.tsx` | 🟠 |
| V6-12 | Échange Pokémon quand enclos plein | `capture/page.tsx`, `game-context.tsx` | 🟠 |
| V6-13 | Sprites jamais en ombre dans le biome | `biomes/[slug]/page.tsx` | 🟡 |
| V6-14 | Spawns randomisés à chaque entrée | `biomes/[slug]/page.tsx` | 🟡 |
| V6-15 | Spawn disparaît après capture | `biomes/[slug]/page.tsx` | 🟡 |
| V6-16 | Toast level-up animé | `game-context.tsx`, `shell.tsx` | 🎨 |
| V6-17 | Supprimer recettes de pièges | `data.ts`, `craft/page.tsx` | 🎨 |
| V6-18 | Barre XP Shell avec XP manquante | `shell.tsx` | 🎨 |

---

## VÉRIFICATIONS FINALES

1. `npx tsc --noEmit` — zéro erreur
2. Créer un dresseur → fermer → rouvrir → tout est là (V6-01)
3. Page d'accueil avec save existant → 2 boutons visibles (V6-02)
4. Recommencer → tout est effacé, formulaire de création s'affiche (V6-03)
5. Se connecter le lendemain → toast de récompense + ressources ajoutées (V6-04)
6. Pokémon faim=1.0 → bouton "Nourrir" désactivé (V6-06)
7. Legendaire en élevage drop 5 ressources, Caterpie drop 1 (V6-07)
8. Starter santé=0 → toujours dans élevage, drop lent (V6-08)
9. Crafter → XP gagnée visible dans la barre (V6-09)
10. Barre XP Shell affiche "X XP avant niveau Y" (V6-10)
11. Sans tech EX-1 → Caverne de Mica verrouillée (V6-11)
12. Enclos plein + capture → overlay d'échange avec grille des Pokémon (V6-12)
13. Pokémon dans le champ du biome → sprite en couleur (jamais en ombre) (V6-13)
14. Sortir et rentrer dans un biome → 4-6 Pokémon différents (V6-14)
15. Aucune recette de piège dans `/craft` (V6-17)
