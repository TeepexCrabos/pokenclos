# Pokénclos

Jeu idle Pokémon sans combat. Le joueur pose des appâts dans des biomes, capture des Pokémon, les élève dans un enclos en gérant leurs besoins (faim, soif, bonheur, santé), et progresse via un arbre de technologies.

## Démarrage rapide

```bash
npm install
npm run dev        # démarre sur http://localhost:3000
npm run build      # build de production (doit passer sans erreur)
npm run test:run   # 106 tests Vitest (toujours verts avant de commit)
```

## Architecture en 5 minutes

```
lib/data.ts              ← TOUTES les données statiques (Pokédex, biomes, recettes, tech)
lib/game-context.tsx     ← État global du jeu + actions (useGame())
lib/eventBus.ts          ← Bus d'événements pour notifier quêtes/succès
lib/quests/              ← Système de quêtes (daily, weekly, main)
lib/achievements/        ← Système de succès avec paliers
components/ui.tsx        ← Composants réutilisables (PokeSprite, Gauge…)
components/shell.tsx     ← Layout commun (header + nav)
app/                     ← Pages Next.js (App Router)
```

## Pattern fondamental : state + ref

Dans `game-context.tsx`, chaque état important (`elevage`, `inventory`…) a un **ref jumeau** :

```ts
const [elevage, setElevage] = useState([...]);
const elevageRef = useRef(elevage);
useEffect(() => { elevageRef.current = elevage; }, [elevage]);
```

Pourquoi ? Les fonctions `useCallback` avec `[]` capturent les valeurs au montage (stale closure). Les refs permettent de toujours lire la valeur **courante** dans les callbacks et le ticker.

## Le Ticker (cœur du jeu)

`setInterval` toutes les 3s dans `game-context.tsx`. À chaque tick :
1. Décroissance de faim/soif/sante/bonheur par Pokémon
2. Calcul des drops de ressources
3. Drops secondaires aléatoires
4. Éclosion des œufs si `hatchAt <= Date.now()`
5. Récupération passive de confiance des biomes

## Ajouter un Pokémon

Dans `lib/data.ts`, ajouter une entrée dans `POKEDEX` :
```ts
{ id: 152, name: 'Germignon', types: ['grass'], habitat: 'grassland',
  captureRate: 45, capture: 45, rarity: 'uncommon',
  biomeId: 'forest', dropResource: 'leaf' },
```
Puis l'ajouter dans le tableau `dex` du biome correspondant dans `BIOMES`.

## Ajouter une tech

Dans `lib/data.ts`, ajouter un `TechNode` dans `TECH_NODES`, puis implémenter l'effet dans `game-context.tsx` (ticker ou actions).

## Persistance

Tout est dans `localStorage` avec le préfixe `pk:`. Clés principales :
- `pk:trainer` — nom, starter, xp, niveau
- `pk:elevage` — liste des Pokémon dans l'enclos
- `pk:inventory` — balls et ressources
- `pk:techState` — état de chaque nœud tech
- `pk:quests.v1` / `pk:achievements.v1` — progression

## Sprites

Depuis GitHub raw CDN (PokéAPI) : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/{id}.png`

Fallback automatique vers `/other/home/{id}.png` si le sprite manque.
