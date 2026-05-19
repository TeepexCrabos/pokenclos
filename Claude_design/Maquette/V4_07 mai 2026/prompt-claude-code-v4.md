# Pokénclos — Prompt de correction V3 pour Claude Code

Tu travailles sur **Pokénclos**, un jeu web idle Next.js 14 / TypeScript / Zustand / Tailwind CSS.
Tu vas corriger 28 bugs identifiés en audit + implémenter 8 nouvelles mécaniques gameplay demandées par le designer.

**Règles générales :**
- Lire le fichier concerné AVANT de le modifier
- Committer après chaque phase : `git commit -m "fix(NC-XX): description"`
- Ne pas introduire de nouvelles dépendances npm
- Conserver les tokens CSS existants (variables de screens.jsx)
- Ne pas casser les interfaces TypeScript sans migrer tous les usages

---

## PHASE 1 — CRITIQUES 🔴 (traiter en premier, tout le reste en dépend)

### NC-01 · Guard d'authentification manquant
**Fichiers :** `components/shell.tsx` + toutes les pages protégées

Créer un hook partagé `hooks/useAuthGuard.ts` :
```ts
export function useAuthGuard() {
  const { trainer } = useGame()
  const router = useRouter()
  useEffect(() => {
    if (trainer === null) router.replace('/')
  }, [trainer, router])
  return trainer
}
```
Appeler `useAuthGuard()` en haut de chaque page :
`app/biomes/page.tsx`, `app/elevage/page.tsx`, `app/craft/page.tsx`, `app/tech/page.tsx`

---

### NC-02 · Drops "Coque" et "Pollen" ne produisent jamais rien
**Fichier :** `lib/game-context.tsx` (drop ticker ~ligne 117)

Le ticker cherche une ressource par `r.icon === e.drop.icon` — fragile et cassé pour Conk (🌰) et Mysti (🌼).

Fix en deux étapes :
1. Ajouter un champ `resourceId: string` aux drops de chaque Pokémon dans `INITIAL_ELEVAGE` (ex: `{ icon:'🌰', label:'Coque', resourceId:'coque', t: ... }`)
2. S'assurer que `'coque'` et `'pollen'` existent dans `INITIAL_RESOURCES` avec `qty: 0`
3. Dans le ticker, chercher par ID : `inv.resources.find(r => r.id === e.drop.resourceId)`
4. Si toujours introuvable (nouvel ID), upsert : ajouter l'entrée avec qty=1 plutôt que silently fail

---

### NC-03 · `setInventory` imbriqué dans `setElevage` (anti-pattern React)
**Fichier :** `lib/game-context.tsx` (lignes 116-130)

Le drop ticker appelle `setInventory` à l'intérieur du callback de `setElevage`. En StrictMode, les updater functions sont appelées deux fois → duplication de ressources.

Fix : utiliser `useReducer` pour gérer elevage + inventory dans un seul dispatch atomique, ou extraire la logique dans un `ref` + flush via `flushSync` hors du callback setState.

Solution recommandée — remplacer par une action unifiée :
```ts
// Au lieu de setElevage(prev => { setInventory(...); return ...; })
// Utiliser un dispatch unique :
dispatch({ type: 'DROP_TICK', payload: { elevageId, resourceId, amount } })
// Le reducer met à jour elevage ET inventory en une seule opération atomique
```

---

## PHASE 2 — MAJEURS 🟠

### NC-04 · Stat "pièges actifs" figée au chargement
**Fichier :** `app/biomes/page.tsx` (ligne ~10)

Remplacer le calcul statique par un état reactif :
```ts
const [trapsActive, setTrapsActive] = useState(() => trapRemaining() > 0 ? 1 : 0)
useEffect(() => {
  const id = setInterval(() => setTrapsActive(trapRemaining() > 0 ? 1 : 0), 1000)
  return () => clearInterval(id)
}, [])
```

---

### NC-05 · Capacité de l'enclos non persistée
**Fichiers :** `app/elevage/page.tsx` + `lib/game-context.tsx`

1. Déplacer `penCap` dans le GameProvider state (défaut : 12)
2. Exposer `extendPen()` qui incrémente penCap de 6 si l'inventaire contient ≥1 'pen2', consomme 1 'pen2'
3. Persister `penCap` en localStorage avec les autres états
4. Dans `addToElevage()`, vérifier `elevage.length >= penCap` avant d'ajouter — retourner false si plein

---

### NC-06 · Tech tree ne débloque pas les recettes de craft
**Fichiers :** `lib/data.ts` + `app/craft/page.tsx` + `lib/game-context.tsx`

1. Dans `lib/data.ts`, remplacer `locked: true` hardcodé par `unlockedBy: 'cr3'` (ID du nœud tech requis) dans les recettes concernées :
   - Chrono Ball : `unlockedBy: 'cr3'`
   - Enclos élargi : `unlockedBy: null, minLevel: 8`
2. Dans `app/craft/page.tsx`, calculer le lock dynamiquement :
   ```ts
   const isLocked = (r: Recipe) => {
     if (r.unlockedBy && techState[r.unlockedBy] !== 'on') return true
     if (r.minLevel && trainer.level < r.minLevel) return true
     return false
   }
   ```
3. Retirer `locked` des constantes statiques — c'est maintenant une fonction

---

### NC-07 · `addToElevage` ne respecte pas la capacité
**Fichier :** `lib/game-context.tsx`

```ts
function addToElevage(entry: ElevageEntry): boolean {
  if (elevage.length >= penCap) return false  // ajouter ce guard
  setElevage(prev => [...prev, entry])
  return true
}
```
Dans la page de capture, si `addToElevage` retourne false, afficher un toast "Enclos plein — étends l'enclos dans /elevage".

---

### NC-08 · Baie par défaut en capture indépendante du piège
**Fichier :** `app/biomes/[slug]/capture/page.tsx` (ligne 30)

```ts
// Remplacer :
const [bait, setBait] = useState<BaitId>('oran')
// Par :
const { trapBait } = useGame()
const [bait, setBait] = useState<BaitId | null>(trapBait ?? null)
```
Si `trapBait` est null, `bait` démarre à null et aucune baie n'est présélectionnée.

---

### NC-09 · localStorage écrit chaque seconde
**Fichier :** `lib/game-context.tsx`

Découpler la persistance du ticker en utilisant un debounce ou un throttle :
```ts
// Remplacer useEffect([elevage]) par :
const saveElevageRef = useRef<ReturnType<typeof setTimeout>>()
useEffect(() => {
  clearTimeout(saveElevageRef.current)
  saveElevageRef.current = setTimeout(() => {
    localStorage.setItem('pk:elevage', JSON.stringify(elevage))
  }, 5000) // sauvegarde au plus toutes les 5s
  return () => clearTimeout(saveElevageRef.current)
}, [elevage])
```
Même pattern pour inventory.

---

## PHASE 3 — CORRECTIONS GAMEPLAY (demandes designer)

### G-01 · Starter non ajouté à l'élevage au login
**Fichier :** `lib/game-context.tsx` + `app/page.tsx`

Dans la fonction `login(profile)`, après avoir setTrainer, appeler :
```ts
addToElevage({
  id: profile.starterId,
  nick: profile.starterName,
  gender: Math.random() > 0.5 ? 'M' : 'F',
  faim: 1.0, soif: 1.0, bonheur: 1.0, sante: 1.0,
  drop: { resourceId: 'berry', icon: '🫐', label: 'Baie', t: Date.now() + 3600000 }
})
```

---

### G-02 · Pokémon initiaux hors starter à retirer
**Fichier :** `lib/game-context.tsx`

Vider `INITIAL_ELEVAGE` (tableau vide `[]`). Le seul Pokémon en élevage au démarrage doit être le starter via G-01.

---

### G-03 · Heure des biomes doit évoluer en temps réel
**Fichier :** `lib/game-context.tsx` + `app/biomes/page.tsx` + `app/biomes/[slug]/page.tsx`

1. Ajouter `gameHour: number` dans le GameProvider, initialisé depuis `new Date().getHours()`
2. Mettre à jour `gameHour` toutes les minutes via `setInterval`
3. Persister uniquement l'offset de départ, pas l'heure elle-même
4. Exporter `gameHour` depuis le contexte
5. Dans les cartes biome et l'en-tête du biome, lire `gameHour` depuis le contexte au lieu d'une valeur statique
6. Ajouter `isNight: boolean` calculé depuis `gameHour` (true si 20h–6h)

---

### G-04 · Météo, heure et appâts doivent influencer les apparitions et chances de capture
**Fichiers :** `lib/data.ts` + `app/biomes/[slug]/page.tsx` + `app/biomes/[slug]/capture/page.tsx`

**Étape 1 — Modéliser les conditions dans lib/data.ts :**
Ajouter aux Pokémon du dex de chaque biome :
```ts
spawnConditions?: {
  timeRange?: [number, number]  // ex: [20, 6] = nuit
  weather?: WeatherType[]       // ex: ['rain', 'mist']
  baitBonus?: Record<BaitId, number>  // ex: { oran: 1.5, sitrus: 2.0 }
}
```

**Étape 2 — Filtrer les spawns par conditions actives :**
Dans `seedSpawns()`, exclure les Pokémon dont les `spawnConditions` ne correspondent pas à `gameHour` et `currentWeather`.

**Étape 3 — Appliquer les bonus de capture :**
Dans le calcul du taux de capture (`computeRate`), multiplier par `spawnConditions.baitBonus[bait]` si défini.

**Important — séparation des responsabilités :**
- Les **baies/appâts** influencent les apparitions ET les chances de capture
- Les **Pokéballs** influencent UNIQUEMENT les chances de capture, jamais les apparitions

---

### G-05 · Équilibrage des taux de capture
**Fichier :** `app/biomes/[slug]/capture/page.tsx` + `lib/data.ts`

Problème actuel : Pokémon déjà capturés ont des chances trop faibles, non-découverts trop élevées.

Nouveau barème :
```ts
// Dans computeRate() :
const repeatedPenalty = dexFound.has(pokemon.id) ? 0.8 : 1.0  // -20% si déjà vu, pas -50%
const baseByCaptureRate = pokemon.captureRate / 255  // normalisé 0-1
const ballMult = getBallMult(ball, waited, isNight)
const baitMult = bait ? (spawnConditions?.baitBonus?.[bait] ?? 1.1) : 1.0
const trustMult = 0.5 + (biomeTrust / 100) * 0.5
const raw = baseByCaptureRate * ballMult * baitMult * trustMult * repeatedPenalty
return Math.min(Math.round(raw * 100), 95)
```

---

### G-06 · Sprites capturés ne doivent plus apparaître en silhouette
**Fichier :** `app/biomes/[slug]/page.tsx` + `lib/game-context.tsx`

Lire `dexFound` depuis le GameProvider (state global, persisté).
Dans `seedSpawns()` et le rendu des spawns, passer `seen = new Set(dexFound[biome.id] ?? [])` depuis le state global — pas depuis `b.dexFound` statique.
Ajouter `dexFound` aux dépendances du useEffect de rotation des spawns (fix NC-16).

---

### G-07 · Jauges faim/soif/santé/bonheur doivent décliner avec le temps
**Fichier :** `lib/game-context.tsx`

Dans le drop ticker (setInterval 1s), ajouter la décroissance des jauges :
```ts
// Taux de décroissance (par seconde) :
const DECAY = {
  soif:   1 / (60 * 30),   // vide en 30 min
  faim:   1 / (60 * 60),   // vide en 60 min
  bonheur:1 / (60 * 90),   // vide en 90 min
  sante:  1 / (60 * 120),  // vide en 120 min (seulement si faim ou soif = 0)
}
setElevage(prev => prev.map(e => ({
  ...e,
  soif:    Math.max(0, e.soif - DECAY.soif),
  faim:    Math.max(0, e.faim - DECAY.faim),
  bonheur: Math.max(0, e.bonheur - DECAY.bonheur),
  sante:   (e.faim <= 0 || e.soif <= 0)
    ? Math.max(0, e.sante - DECAY.sante)
    : Math.min(1, e.sante + 0.0001),  // légère remontée si bien nourri
})))
```

---

### G-08 · Santé et bonheur remontent quand faim + soif sont à 100%
**Fichier :** `lib/game-context.tsx`

Déjà intégré dans G-07 (ligne `Math.min(1, e.sante + 0.0001)`).
Ajouter pour le bonheur :
```ts
bonheur: (e.faim >= 0.8 && e.soif >= 0.8)
  ? Math.min(1, e.bonheur + 1/(60*120))   // remonte si bien nourri
  : Math.max(0, e.bonheur - DECAY.bonheur)
```

---

### G-09 · Bonheur influence la production de ressources
**Fichier :** `lib/game-context.tsx` (drop ticker)

Multiplier le taux de drop par le bonheur :
```ts
// La ressource droppée doit valoir au moins 1 si bonheur > 0
// Bonus : bonheur > 0.8 → drop toutes les 45min au lieu de 60min
const dropInterval = e.bonheur >= 0.8
  ? DROP_INTERVAL * 0.75   // 25% plus rapide si heureux
  : DROP_INTERVAL
```
Afficher dans l'UI élevage : icône ⭐ + "Production accélérée" si bonheur ≥ 80%.

---

### G-10 · Système de sexe pour les Pokémon
**Fichiers :** `lib/game-context.tsx` + `lib/data.ts` + `components/ui.tsx`

1. Ajouter `gender: 'M' | 'F' | 'N'` au type `ElevageEntry`
2. À `addToElevage()`, assigner aléatoirement M ou F (50/50, sauf Pokémon légendaires → 'N')
3. Afficher une icône ♂/♀ discrète sur chaque carte d'élevage
4. Persister le genre en localStorage avec le reste de l'élevage

---

### G-11 · Reproduction — œufs et éclosion
**Fichiers :** `lib/game-context.tsx` + `app/elevage/page.tsx` + `lib/data.ts`

**Modèle de données :**
```ts
type Egg = {
  id: string
  parentIds: [string, string]
  speciesPool: number[]  // IDs Pokémon possibles à l'éclosion
  hatchAt: number        // timestamp
  laidAt: number
}
```

**Logique de reproduction :**
1. Ajouter `eggs: Egg[]` dans le GameProvider state, persisté en localStorage
2. Ajouter `lastLaidAt?: number` sur `ElevageEntry` (cooldown femelle)
3. Créer `tryBreed(maleId: string, femaleId: string): boolean` dans le GameProvider :
   - Vérifier compatibilité (même groupe d'œuf ou même type — simplifier : même type principal)
   - Vérifier cooldown femelle (`Date.now() - lastLaidAt > BREED_COOLDOWN` = 4h)
   - Vérifier bonheur des deux parents ≥ 0.7
   - Si ok : créer un Egg avec `hatchAt = Date.now() + HATCH_DURATION` (2h)
4. Dans le drop ticker, vérifier les œufs à éclore :
   - Si `Date.now() >= egg.hatchAt`, appeler `addToElevage()` avec un Pokémon aléatoire de `speciesPool`
   - Retirer l'œuf de la liste
   - Ajouter l'XP d'éclosion au trainer
5. Dans `/elevage`, afficher les couples compatibles avec un bouton "Faire se reproduire"
6. Afficher la liste des œufs en cours d'incubation avec un timer de progression

---

### G-12 · Système d'XP et de niveaux
**Fichier :** `lib/game-context.tsx` + partout où XP est gagné

Ajouter `xp: number` et `level: number` au trainer (persistés).

Créer `gainXP(amount: number)` dans le GameProvider :
```ts
function gainXP(amount: number) {
  setTrainer(prev => {
    if (!prev) return prev
    const newXP = prev.xp + amount
    const xpToNext = prev.level * 100  // 100xp au niv.1, 200 au niv.2, etc.
    if (newXP >= xpToNext) {
      gainTechPoints(1)  // 1 point tech par niveau
      return { ...prev, xp: newXP - xpToNext, level: prev.level + 1 }
    }
    return { ...prev, xp: newXP }
  })
}
```

XP gagnée dans chaque situation :
- Capture réussie : `gainXP(10 + pokemon.captureRate / 10)`
- Éclosion d'œuf : `gainXP(30)`
- Vente d'un Pokémon : `gainXP(15)`

Afficher la barre XP dans le Shell (sous le nom du dresseur).

---

### G-13 · Vente de Pokémon
**Fichier :** `app/elevage/page.tsx` + `lib/game-context.tsx`

1. Ajouter `sellPokemon(elevageId: string)` dans le GameProvider :
   - Retirer le Pokémon de `elevage`
   - Appeler `gainXP(15)`
   - Afficher un toast "Pokémon vendu — +15 XP"
2. Ajouter un bouton "Vendre" sur chaque carte d'élevage (avec confirmation modale simple)
3. Ne pas permettre la vente du starter (flag `isStarter: boolean` sur ElevageEntry)

---

### G-14 · Points tech gagnés à chaque niveau
**Fichier :** `lib/game-context.tsx`

Ajouter `techPoints: number` dans le GameProvider (persisté, défaut: 0).
Créer `gainTechPoints(n: number)` et `spendTechPoints(n: number): boolean`.
Appeler `gainTechPoints(1)` dans `gainXP()` lors d'un level-up (voir G-12).
Dans `app/tech/page.tsx`, le bouton "Débloquer" appelle `spendTechPoints(node.cost)` — déjà partiellement implémenté, vérifier que `techPoints` affiché dans le Shell est bien dynamique.

---

## PHASE 4 — MINEURS 🟡

### NC-10 · "Aucun ×1.0" affiché sans baie sélectionnée
**Fichier :** `app/biomes/[slug]/capture/page.tsx` ligne 145
```tsx
{bait !== null && (
  <span className="pill">+ {baitMeta.name} ×{baitMeta.mult.toFixed(1)}</span>
)}
```

### NC-11 · feedAll nourrit les premiers, pas les plus urgents
**Fichier :** `lib/game-context.tsx`
```ts
const sorted = [...prev].sort((a, b) => a.faim - b.faim)  // plus affamés en premier
```

### NC-12 · Chrono Ball sans indicateur de progression
**Fichier :** `app/biomes/[slug]/capture/page.tsx`
Afficher sous la Chrono Ball : `"×{currentMult.toFixed(1)} (+0.1/min)"` avec le multiplicateur calculé en temps réel depuis `waited`.

### NC-13 · Flash silhouettes au chargement du biome
**Fichier :** `app/biomes/[slug]/page.tsx` ligne ~34
Initialiser les spawns APRÈS le premier `markSeen` :
```ts
const [spawns, setSpawns] = useState<Spawn[]>([])
useEffect(() => {
  if (!b) return
  b.dexFound.forEach(id => markSeen(b.id, id))
  setSpawns(seedSpawns(b.dex, new Set(dexFound[b.id] ?? [])))
}, [b])
```

### NC-14 · Bait à 0 stock consommé silencieusement
**Fichier :** `app/biomes/[slug]/capture/page.tsx`
Avant `doThrow()`, si `bait !== null && getQty(bait) === 0` : afficher un warning "Tu n'as plus de [Baie] — lancer sans appât ?" et resetter `bait` à null.

### NC-15 · Double navigation au login
**Fichier :** `app/page.tsx` lignes 13-17
Supprimer le `useEffect` de redirection — la redirection est déjà faite dans `onLogin` via `router.push('/biomes')`.

### NC-16 · Spawns ne reflètent pas les captures de la session
**Fichier :** `app/biomes/[slug]/page.tsx`
Ajouter `dexFound` aux dépendances du useEffect de rotation :
```ts
useEffect(() => { /* rotation spawns */ }, [b, dexFound])
```

---

## PHASE 5 — CODE MORT 🔵

### NC-17 · Supprimer `toneColor` inutilisé
`app/biomes/[slug]/capture/page.tsx` ligne 65 — supprimer la déclaration.

### NC-18 · Supprimer `POKEDEX` import inutile
`app/page.tsx` ligne 7 — retirer `POKEDEX` de l'import.

### NC-19 · Clé React par index dans /craft
`app/craft/page.tsx` ligne 89 — remplacer `key={i}` par `key={r.id}`.

### NC-20 · `markSeen` optimisé au mount
`app/biomes/[slug]/page.tsx` ligne ~38 — ajouter un guard :
```ts
b.dexFound.forEach(id => {
  if (!dexFound[b.id]?.has(id)) markSeen(b.id, id)  // appeler seulement si vraiment nouveau
})
```

### NC-21 · Double-clic "Crafter" crée deux timeouts
`app/craft/page.tsx` lignes 145-148 :
```ts
const flashRef = useRef<ReturnType<typeof setTimeout>>()
// ...
clearTimeout(flashRef.current)
flashRef.current = setTimeout(() => setFlash(null), 1500)
```

---

## PHASE 6 — VISUELS & UX 🎨

### NC-22 · Spawns qui se chevauchent
Ajouter une fonction `placeWithoutOverlap(existing: Position[], minDist = 120): Position` :
```ts
function placeWithoutOverlap(existing: Position[]): Position {
  for (let i = 0; i < 30; i++) {
    const pos = { x: 10 + Math.random() * 75, y: 10 + Math.random() * 55 }
    if (existing.every(p => Math.hypot(p.x - pos.x, p.y - pos.y) > 15)) return pos
  }
  return { x: 10 + Math.random() * 75, y: 10 + Math.random() * 55 }
}
```

### NC-23 · Spawns masqués par le panneau piège
Limiter `y` à max 60% : `y: 10 + Math.random() * 50` (au lieu de 60).

### NC-24 · Panneau piège déborde sur petits écrans
Ajouter `flexWrap: 'wrap'` et `gap: 8` sur le panneau piège.

### NC-25 · Grilles non responsive
Remplacer toutes les grilles fixes par :
```ts
gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))'
```
Fichiers : `app/biomes/page.tsx`, `app/elevage/page.tsx`, `app/craft/page.tsx`

### NC-26 · Miniatures Pokémon débordent dans les cartes biome
`app/biomes/page.tsx` — ajouter `flexWrap: 'wrap'` sur le conteneur de sprites dex.

### NC-27 · PokeSprite garde l'ancienne URL si `id` change
`components/ui.tsx` — ajouter un useEffect pour reset le src quand l'id change :
```ts
useEffect(() => setSrc(sprite(id)), [id])
```

### NC-28 · État vide dans /elevage
`app/elevage/page.tsx` — ajouter avant la grille :
```tsx
{elevage.length === 0 && (
  <div style={{ textAlign: 'center', padding: '48px', color: 'var(--ink3)' }}>
    <p style={{ fontSize: 14 }}>Ton enclos est vide.</p>
    <p style={{ fontSize: 12, marginTop: 6 }}>Capture des Pokémon dans les biomes pour commencer.</p>
  </div>
)}
```

---

## RÉCAPITULATIF DES PHASES

| Phase | Contenu | Priorité |
|-------|---------|----------|
| 1 | NC-01 NC-02 NC-03 | 🔴 Critique |
| 2 | NC-04 à NC-09 | 🟠 Majeur |
| 3 | G-01 à G-14 gameplay | 🟠 Nouvelles mécaniques |
| 4 | NC-10 à NC-16 | 🟡 Mineur |
| 5 | NC-17 à NC-21 | 🔵 Code mort |
| 6 | NC-22 à NC-28 | 🎨 Visuels |
| **Total** | **42 items** | |
