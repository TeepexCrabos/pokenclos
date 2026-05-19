/**
 * game-context.tsx — Cœur du jeu Pokénclos
 *
 * Ce fichier exporte :
 *  - GameProvider : à wrapper autour de l'app (voir app/providers.tsx)
 *  - useGame()    : hook à appeler dans n'importe quelle page pour accéder à l'état
 *
 * ARCHITECTURE CLEF — Le pattern "state + ref" :
 *   React useState déclenche un re-render quand la valeur change.
 *   Les fonctions useCallback avec `[]` (dépendances vides) capturent les valeurs
 *   initiales du state → "stale closure". Pour éviter ça, chaque state critique
 *   est doublé d'un ref (ex: elevageRef miroite elevage). Les actions lisent
 *   toujours le ref (valeur courante), jamais le state directement.
 *
 * TICKER (setInterval 3s) :
 *   Toutes les 3 secondes, le ticker met à jour faim/soif/bonheur/sante de chaque
 *   Pokémon, gère les drops de ressources, fait éclore les œufs, et récupère
 *   la confiance des biomes. Il lit tout via les refs pour avoir les valeurs fraîches.
 *
 * PERSISTANCE :
 *   Chaque état est sauvegardé dans localStorage (clés préfixées "pk:").
 *   L'élevage et l'inventaire sont sauvés avec un debounce de 5s pour
 *   éviter d'écrire à chaque tick. Tout est restauré au démarrage.
 */
'use client';

import {
  createContext, useContext, useState, useEffect, useRef, useMemo, useCallback, ReactNode,
} from 'react';
import {
  Ball, Resource, ElevageEntry, Egg, Trainer, Recipe,
  INITIAL_BALLS, INITIAL_RESOURCES, INITIAL_ELEVAGE,
  TECH_NODES, BIOMES, POKEDEX, LEGENDARY_IDS,
  BREED_COOLDOWN_MS, BREED_COOLDOWN_NID_MS, BREED_MIN_HAPPINESS, BREED_CHILD_HAPPINESS,
  HATCH_DURATION_MS, HATCH_DURATION_EL3_MS, HATCH_RETRY_DELAY_MS,
  FEEDER_DURATION_MS, WATERER_DURATION_MS, CUSHION_DURATION_MS,
  RARE_FORM_PROBABILITY, RARE_FORM_DROP_MULTIPLIER, assignGender,
  xpToNextLevel,
  DROP_QUANTITY_BY_RARITY, DROP_BASE_MINUTES_BY_RARITY,
  PEN_EXTENSIONS, PEN_BASE_CAPACITY, PEN_MAX_EXTENSIONS,
  getEffectiveIngredients, getEffectiveOutput,
} from './data';
import { eventBus } from './eventBus';
import { runSaveMigrations } from './save-version';
import type { BiomeId, ResourceId } from './quests/types';

// ── Types internes au module ─────────────────────────────────────────
type DailyRewardInfo = { streak: number; stone: number; oran: number; ball?: string; ballQty?: number };

// Points de technologie = total des sources − ce qui a été dépensé.
// Ils ne sont PAS stockés en state : toujours recalculés à la volée.
export type TechPointsSources = {
  fromLevels: number;           // 1 pt par niveau de dresseur
  fromBiomesCompleted: number;  // 1 pt par biome entièrement exploré (max 10)
  fromPokedexMilestones: number;// 1 pt à 50, 100, 151 Pokémon capturés
  fromLegendaries: number;      // 1 pt par légendaire capturé (max 5)
  total: number;
};

function computeTechPointsSources(
  trainerLevel: number,
  elevageIds: number[],
  soldIds: number[],
  dexFound: Record<string, number[]>,
  capturedLegendaries: number[],
): TechPointsSources {
  const capturedSet = new Set([...elevageIds, ...soldIds]);
  const biomesCompleted = BIOMES.filter(b => b.dex.every(id => capturedSet.has(id))).length;
  const dexCount = new Set([...Object.values(dexFound).flat(), ...capturedSet]).size;
  const fromLevels = trainerLevel;
  const fromBiomesCompleted = Math.min(10, biomesCompleted);
  let fromPokedexMilestones = 0;
  if (dexCount >= 50)  fromPokedexMilestones++;
  if (dexCount >= 100) fromPokedexMilestones++;
  if (dexCount >= 151) fromPokedexMilestones++;
  const fromLegendaries = Math.min(5, capturedLegendaries.filter(id => LEGENDARY_IDS.includes(id)).length);
  const total = fromLevels + fromBiomesCompleted + fromPokedexMilestones + fromLegendaries;
  return { fromLevels, fromBiomesCompleted, fromPokedexMilestones, fromLegendaries, total };
}
export type DropToast = { id: number; icon: string; name: string; qty: number; pokeName: string; pokemonId?: number; expiresAt: number };

const DAILY_REWARDS: { stone: number; oran: number; ball?: { id: string; qty: number } }[] = [
  { stone: 2,  oran: 2  },
  { stone: 4,  oran: 4  },
  { stone: 6,  oran: 6  },
  { stone: 8,  oran: 8  },
  { stone: 10, oran: 10 },
  { stone: 10, oran: 10, ball: { id: 'superball', qty: 1 } },
  { stone: 20, oran: 20, ball: { id: 'hyperball', qty: 1 } },
];

// Ticker toutes les 3s. Augmenter TICK_MS réduit les re-renders (perf) mais
// rend les stats moins réactives. TICK_SECS est utilisé pour scaler les deltas.
const TICK_MS   = 3000;
const TICK_SECS = TICK_MS / 1000;

// Decay par tick : faim se vide en 60 min, soif en 30 min, santé en 2h (si affamé)
const DECAY = {
  soif:  TICK_SECS / (60 * 30),
  faim:  TICK_SECS / (60 * 60),
  sante: TICK_SECS / (60 * 120),
};
// ── Types ────────────────────────────────────────────────────────────
type Inventory = { balls: Ball[]; resources: Resource[] };

type PenCost = { stone: number; nut: number; silk: number };

type GameContextType = {
  trainer: Trainer | null;
  welcomedBack: boolean;
  inventory: Inventory;
  elevage: ElevageEntry[];
  eggs: Egg[];
  trapBait: string | null;
  dexFound: Record<string, number[]>;
  techPoints: number;
  techPointsSources: TechPointsSources;
  penExtensions: number;
  penCap: number;
  gameHour: number;
  biomeTrust: Record<string, number>;
  biomeLastBait: Record<string, string>;
  setTrapBait: (id: string | null, biomeId?: string) => void;
  login: (profile: { name: string; starter: number }) => void;
  logout: () => void;
  dismissWelcome: () => void;
  addRes: (id: string, delta: number) => void;
  addBall: (id: string, delta: number) => void;
  getRes: (id: string) => number;
  getBall: (id: string) => number;
  feedAll: () => void;
  waterAll: () => void;
  feedOne: (idx: number) => void;
  waterOne: (idx: number) => void;
  feedMeat: (idx: number) => void;
  craft: (recipe: Recipe) => boolean;
  addToElevage: (pokemonId: number, opts?: { isStarter?: boolean; gender?: 'M' | 'F' | 'N' }) => boolean;
  hatchEggManual: (eggId: string) => 'ok' | 'full' | 'error';
  swapPokemon: (releaseAt: number, newPokemonId: number) => void;
  sellPokemon: (capturedAt: number) => void;
  tryBreed: (capturedAtA: number, capturedAtB: number) => boolean;
  markSeen: (biomeId: string, pokemonId: number) => void;
  markSeenEverywhere: (pokemonId: number) => void;
  unlockTech: (nodeId: string) => void;
  getTechState: (id: string) => string;
  extendPen: () => boolean;
  nextPenCost: () => PenCost;
  gainXP: (amount: number) => void;
  installItem: (capturedAt: number, itemId: 'feeder' | 'waterer' | 'wat2' | 'cushion') => boolean;
  xpFromCapture: (rarity: string) => number;
  resetGame: () => void;
  decreaseBiomeTrust: (biomeId: string, amount?: number) => void;
  increaseBiomeTrust: (biomeId: string, amount?: number) => void;
  getCapturedSpecies: () => number[];
  recordCapture: (pokemonId: number, biomeId: string, ballId: string, weather: string, timestamp: number) => void;
  activeBait: { id: string; expiresAt: number } | null;
  xpFromSell: (rarity: string) => number;
  dailyRewardInfo: DailyRewardInfo | null;
  dismissDailyReward: () => void;
  dropToasts: DropToast[];
  clearDropToasts: () => void;
};

const GameCtx = createContext<GameContextType | null>(null);

export function useGame() {
  const ctx = useContext(GameCtx);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
}

// ── localStorage helpers ─────────────────────────────────────────────
function loadLS<T>(key: string, fallback: () => T): T {
  if (typeof window === 'undefined') return fallback();
  try {
    const v = localStorage.getItem(key);
    return v !== null ? JSON.parse(v) : fallback();
  } catch { return fallback(); }
}

function normalizeTrainer(t: Partial<Trainer> | null): Trainer | null {
  if (!t) return null;
  return { name: t.name ?? '', starter: t.starter ?? 1, xp: t.xp ?? 0, level: t.level ?? 1 };
}

const INITIAL_TECH_STATE: Record<string, string> = Object.fromEntries(
  TECH_NODES.map(n => [n.id, n.requires.length === 0 ? 'avail' : 'lock'])
);

// Biome ID migration (old → new)
const BIOME_ID_MAP: Record<string, string> = {
  foret: 'forest', plaine: 'prairie', caverne: 'cave',
  marecage: 'swamp', ruines: 'ruins', volcan: 'volcano',
};

// ── Types internes ────────────────────────────────────────────────────
// Un drop en attente d'être ajouté à l'inventaire (produit pendant un tick)
type PendingDrop = { resourceId: string; qty: number; pokemonId: number; nick: string };

// ── Helpers purs (définis hors du composant pour avoir des références stables) ──
// Ces fonctions n'ont pas besoin de l'état React : elles peuvent être déclarées
// au niveau module sans causer de re-renders.

// Multiplicateur de QUANTITÉ droppée selon le bonheur (0–1)
function getDropQuantityModifier(bonheur: number): number {
  if (bonheur >= 0.8) return 1.5;  // très heureux → bonus
  if (bonheur >= 0.5) return 1.0;  // neutre
  if (bonheur >= 0.2) return 0.6;  // malheureux
  return 0.2;                       // très malheureux → quasi rien
}

// Multiplicateur de DÉLAI entre drops (plus le pokémon est heureux, plus c'est rapide)
function getDropTimeModifier(bonheur: number): number {
  if (bonheur >= 1.0) return 1.0;  // max bonheur → délai normal
  if (bonheur >= 0.5) return 1.5;  // ×1.5 plus long
  if (bonheur >  0.0) return 2.5;  // ×2.5 plus long
  return 3.0;                       // malheureux complet → ×3
}

function getPenCap(exts: number): number {
  if (exts <= 0) return PEN_BASE_CAPACITY;
  return PEN_EXTENSIONS[Math.min(exts, PEN_MAX_EXTENSIONS) - 1].capacity;
}

// ── Drops secondaires ─────────────────────────────────────────────────
// En plus du drop principal (défini dans POKEDEX.dropResource), certains Pokémon
// ont une chance de dropper une ressource bonus selon des conditions (biome, rareté…).
// Le système est déclaratif : on décrit les conditions en JSON, pas en if/else.

type SecondaryDropCondition =
  | { type: 'primary_resource'; resource: string }
  | { type: 'biome'; biomes: string[] }
  | { type: 'rarity_min'; rarity: 'very_common' | 'common' | 'uncommon' | 'rare' | 'very_rare' | 'legendary' }
  | { type: 'and'; conditions: SecondaryDropCondition[] }
  | { type: 'or'; conditions: SecondaryDropCondition[] };

const RARITY_ORDER: Array<'very_common' | 'common' | 'uncommon' | 'rare' | 'very_rare' | 'legendary'> =
  ['very_common', 'common', 'uncommon', 'rare', 'very_rare', 'legendary'];

const SECONDARY_DROPS: Array<{ resource: ResourceId; probability: number; condition: SecondaryDropCondition }> = [
  {
    resource: 'nut', probability: 0.20,
    condition: { type: 'or', conditions: [
      { type: 'primary_resource', resource: 'leaf' },
      { type: 'primary_resource', resource: 'mushroom' },
    ]},
  },
  {
    resource: 'oran', probability: 0.15,
    condition: { type: 'or', conditions: [
      { type: 'primary_resource', resource: 'leaf' },
      { type: 'biome', biomes: ['forest', 'prairie'] },
    ]},
  },
  {
    resource: 'peche', probability: 0.20,
    condition: { type: 'primary_resource', resource: 'nectar' },
  },
  {
    resource: 'kika', probability: 0.10,
    condition: { type: 'primary_resource', resource: 'ember' },
  },
  {
    resource: 'pamtre', probability: 0.08,
    condition: { type: 'and', conditions: [
      { type: 'primary_resource', resource: 'water' },
      { type: 'biome', biomes: ['swamp'] },
    ]},
  },
  {
    resource: 'sitrus', probability: 0.08,
    condition: { type: 'or', conditions: [
      { type: 'and', conditions: [
        { type: 'primary_resource', resource: 'leaf' },
        { type: 'rarity_min', rarity: 'rare' },
      ]},
      { type: 'biome', biomes: ['volcano'] },
    ]},
  },
];

function evaluateDropCondition(
  condition: SecondaryDropCondition,
  primaryResource: string,
  biomeId: string,
  rarity: string,
): boolean {
  switch (condition.type) {
    case 'primary_resource': return primaryResource === condition.resource;
    case 'biome':            return condition.biomes.includes(biomeId);
    case 'rarity_min':       return (
      RARITY_ORDER.indexOf(rarity as typeof RARITY_ORDER[number]) >=
      RARITY_ORDER.indexOf(condition.rarity)
    );
    case 'and': return condition.conditions.every(c => evaluateDropCondition(c, primaryResource, biomeId, rarity));
    case 'or':  return condition.conditions.some(c =>  evaluateDropCondition(c, primaryResource, biomeId, rarity));
  }
}

function rollSecondaryDrops(
  primaryResource: string,
  biomeId: string,
  rarity: string,
): Array<{ resource: ResourceId }> {
  const eligible  = SECONDARY_DROPS.filter(d => evaluateDropCondition(d.condition, primaryResource, biomeId, rarity));
  const succeeded = eligible.filter(d => Math.random() < d.probability);
  // Cap à 3 drops — les moins probables (plus rares) passent en premier si le cap est atteint
  return succeeded.sort((a, b) => a.probability - b.probability).slice(0, 3).map(d => ({ resource: d.resource }));
}

// Crée une entrée d'élevage pour un Pokémon fraîchement capturé ou éclos.
// Les stats démarrent au max (faim=1, soif=1, sante=1) sauf bonheur à 0.8.
// drop.t (en secondes) est décalé aléatoirement pour éviter que tous les Pokémon
// droppent au même moment au lancement.


function buildEntry(pokemonId: number, opts?: { isStarter?: boolean; gender?: 'M' | 'F' | 'N' }): ElevageEntry {
  const sp     = POKEDEX.find(p => p.id === pokemonId);
  const nick   = sp?.name ?? `#${pokemonId}`;
  const resId  = sp?.dropResource ?? 'leaf';
  const resObj = INITIAL_RESOURCES.find(r => r.id === resId);
  const gender = opts?.gender ?? assignGender(pokemonId);
  return {
    id: pokemonId, nick,
    faim: 1, soif: 1, bonheur: 0.8, sante: 1,
    capturedAt: Date.now(),
    gender,
    isStarter: opts?.isStarter,
    drop: {
      name: resObj?.label ?? resId,
      icon: resObj?.icon ?? '✦',
      resourceId: resId,
      t: 60 + Math.floor(Math.random() * 180),
    },
  };
}

function xpFromCapture(rarity: string): number {
  switch (rarity) {
    case 'legendary':   return 500;
    case 'very_rare':   return 150;
    case 'rare':        return 75;
    case 'uncommon':    return 40;
    case 'common':      return 20;
    default:            return 10; // very_common
  }
}

function xpFromSell(rarity: string): number {
  switch (rarity) {
    case 'legendary':   return 250;
    case 'very_rare':   return 75;
    case 'rare':        return 40;
    case 'uncommon':    return 20;
    case 'common':      return 10;
    default:            return 5;  // very_common
  }
}

// ── Provider ─────────────────────────────────────────────────────────
// Migrations exécutées une seule fois avant la première lecture du localStorage.
let _migrationsDone = false;
function ensureMigrations() {
  if (_migrationsDone || typeof window === 'undefined') return;
  _migrationsDone = true;
  runSaveMigrations();
}

export function GameProvider({ children }: { children: ReactNode }) {
  ensureMigrations();

  const [trainer, setTrainer] = useState<Trainer | null>(() =>
    normalizeTrainer(loadLS<Partial<Trainer> | null>('pk:trainer', () => null))
  );
  const [welcomedBack, setWelcomedBack] = useState(() =>
    loadLS<Partial<Trainer> | null>('pk:trainer', () => null) !== null
  );

  // Inventory migration: count→qty, name→label, old ball IDs→new
  const [inventory, setInventory] = useState<Inventory>(() => {
    if (typeof window === 'undefined') return { balls: INITIAL_BALLS, resources: INITIAL_RESOURCES };
    try {
      const v = localStorage.getItem('pk:inventory');
      if (!v) return { balls: INITIAL_BALLS, resources: INITIAL_RESOURCES };
      const saved = JSON.parse(v);
      const oldIdMap: Record<string, string> = {
        pokeball:'poke', superball:'super', hyperball:'hyper', nightball:'nuit', chronoball:'chrono',
      };
      const resources: Resource[] = INITIAL_RESOURCES.map(r => {
        const s = (saved.resources ?? []).find((x: Record<string,unknown>) => x.id === r.id);
        return s ? { ...r, qty: (s.qty as number) ?? (s.count as number) ?? 0 } : r;
      });
      // Also restore crafted items not in INITIAL_RESOURCES (feeder, wat2, cushion…)
      const knownIds = new Set(INITIAL_RESOURCES.map(r => r.id));
      for (const s of (saved.resources ?? [])) {
        if (!knownIds.has(s.id) && (s.qty ?? 0) > 0) {
          resources.push({ id: s.id, label: s.label ?? s.id, qty: s.qty, icon: s.icon ?? '✦', category: s.category ?? 'misc', description: s.description ?? '' });
        }
      }
      const balls: Ball[] = INITIAL_BALLS.map(b => {
        const oldId = oldIdMap[b.id];
        const s = (saved.balls ?? []).find((x: Record<string,unknown>) => x.id === b.id || x.id === oldId);
        return s ? { ...b, count: (s.count as number) ?? 0 } : b;
      });
      return { balls, resources };
    } catch { return { balls: INITIAL_BALLS, resources: INITIAL_RESOURCES }; }
  });

  const [elevage, setElevage] = useState<ElevageEntry[]>(() =>
    loadLS('pk:elevage', () => INITIAL_ELEVAGE)
  );
  const [eggs, setEggs] = useState<Egg[]>(() =>
    loadLS('pk:eggs', () => [])
  );
  const [activeBait, setActiveBait] = useState<{ id: string; expiresAt: number } | null>(() =>
    loadLS('pk:activeBait', () => null)
  );

  // dexFound migration: old biome IDs → new
  const [dexFound, setDexFound] = useState<Record<string, number[]>>(() => {
    const saved = loadLS<Record<string, unknown>>('pk:dexFound', () => ({}));
    const migrated: Record<string, number[]> = {};
    for (const [key, val] of Object.entries(saved)) {
      const newKey = BIOME_ID_MAP[key] ?? key;
      if (BIOMES.some(b => b.id === newKey) && Array.isArray(val)) {
        migrated[newKey] = val as number[];
      }
    }
    return migrated;
  });

  // techState: migrate EL-6 → EL-3, reset if unknown format
  const [techState, setTechState] = useState<Record<string, string>>(() => {
    const saved = loadLS<Record<string, string>>('pk:techState', () => INITIAL_TECH_STATE);
    if (saved['EX-1'] === undefined) return { ...INITIAL_TECH_STATE };
    const validIds = new Set<string>(TECH_NODES.map(n => n.id));
    const migrated: Record<string, string> = { ...INITIAL_TECH_STATE };
    for (const [id, state] of Object.entries(saved)) {
      if (!validIds.has(id)) {
        if (id === 'EL-6' && state === 'on') { migrated['EL-2'] = 'on'; migrated['EL-3'] = 'on'; }
        continue;
      }
      if (state === 'on') migrated[id] = 'on';
    }
    TECH_NODES.forEach(n => {
      if (migrated[n.id] !== 'on') {
        migrated[n.id] = n.requires.every(r => migrated[r] === 'on') ? 'avail' : 'lock';
      }
    });
    return migrated;
  });

  const [capturedLegendaries, setCapturedLegendaries] = useState<number[]>(() =>
    loadLS('pk:capturedLegendaries', () => [])
  );
  const [biomesCompletedKnown, setBiomesCompletedKnown] = useState<string[]>(() =>
    loadLS('pk:biomesCompletedKnown', () => [])
  );

  // penExtensions replaces penCap
  const [penExtensions, setPenExtensions] = useState<number>(() =>
    loadLS('pk:penExtensions', () => 0)
  );
  const penCap = getPenCap(penExtensions);

  const [gameHour, setGameHour] = useState(() => new Date().getHours());

  const [biomeTrust, setBiomeTrust] = useState<Record<string, number>>(() =>
    loadLS('pk:biomeTrust', () => Object.fromEntries(BIOMES.map(b => [b.id, 100])))
  );

  const [soldIds, setSoldIds] = useState<number[]>(() =>
    loadLS('pk:soldIds', () => [])
  );
  const [biomeLastBait, setBiomeLastBait] = useState<Record<string, string>>(() =>
    loadLS('pk:biomeLastBait', () => ({}))
  );

  const [dailyRewardInfo, setDailyRewardInfo] = useState<DailyRewardInfo | null>(null);
  const [dropToasts, setDropToasts] = useState<DropToast[]>([]);


  // ── Refs miroirs ──────────────────────────────────────────────────
  // Problème : les fonctions useCallback avec `[]` (dépendances vides) ne voient
  // jamais les nouvelles valeurs du state (stale closure). Solution : chaque state
  // important a un ref jumeau. Le ref est synchronisé via useEffect à chaque render,
  // et les callbacks lisent le ref — jamais le state directement.
  const elevageRef               = useRef(elevage);
  const inventoryRef             = useRef(inventory);
  const eggsRef                  = useRef(eggs);
  const penExtensionsRef         = useRef(penExtensions);
  const trainerRef               = useRef(trainer);
  const techStateRef             = useRef(techState);
  const activeBaitRef            = useRef(activeBait);
  const soldIdsRef               = useRef(soldIds);
  const capturedLegendariesRef   = useRef(capturedLegendaries);
  useEffect(() => { elevageRef.current = elevage; }, [elevage]);
  useEffect(() => { inventoryRef.current = inventory; }, [inventory]);
  useEffect(() => { eggsRef.current = eggs; }, [eggs]);
  useEffect(() => { penExtensionsRef.current = penExtensions; }, [penExtensions]);
  useEffect(() => { trainerRef.current = trainer; }, [trainer]);
  useEffect(() => { techStateRef.current = techState; }, [techState]);
  useEffect(() => { activeBaitRef.current = activeBait; }, [activeBait]);
  useEffect(() => { soldIdsRef.current = soldIds; }, [soldIds]);
  useEffect(() => { capturedLegendariesRef.current = capturedLegendaries; }, [capturedLegendaries]);

  // ── Persistance localStorage ──────────────────────────────────────
  // Élevage et inventaire sont sauvés avec un debounce de 5s pour ne pas
  // écrire dans le localStorage à chaque tick (toutes les 3s = I/O trop fréquent).
  // Les autres états sont sauvés immédiatement car ils changent peu souvent.
  const saveElevTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saveInvTimer  = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    clearTimeout(saveElevTimer.current);
    saveElevTimer.current = setTimeout(() => {
      localStorage.setItem('pk:elevage', JSON.stringify(elevage));
    }, 5000);
    return () => clearTimeout(saveElevTimer.current);
  }, [elevage]);
  useEffect(() => {
    clearTimeout(saveInvTimer.current);
    saveInvTimer.current = setTimeout(() => {
      localStorage.setItem('pk:inventory', JSON.stringify(inventory));
    }, 5000);
    return () => clearTimeout(saveInvTimer.current);
  }, [inventory]);
  useEffect(() => { localStorage.setItem('pk:eggs',            JSON.stringify(eggs));           }, [eggs]);
  useEffect(() => { localStorage.setItem('pk:activeBait',      JSON.stringify(activeBait));      }, [activeBait]);
  useEffect(() => { localStorage.setItem('pk:dexFound',        JSON.stringify(dexFound));        }, [dexFound]);
  useEffect(() => { localStorage.setItem('pk:capturedLegendaries', JSON.stringify(capturedLegendaries)); }, [capturedLegendaries]);
  useEffect(() => { localStorage.setItem('pk:biomesCompletedKnown', JSON.stringify(biomesCompletedKnown)); }, [biomesCompletedKnown]);
  useEffect(() => { localStorage.setItem('pk:techState',       JSON.stringify(techState));       }, [techState]);
  useEffect(() => { localStorage.setItem('pk:penExtensions',   JSON.stringify(penExtensions));   }, [penExtensions]);
  useEffect(() => { localStorage.setItem('pk:biomeTrust',      JSON.stringify(biomeTrust));      }, [biomeTrust]);
  useEffect(() => { localStorage.setItem('pk:soldIds',        JSON.stringify(soldIds));        }, [soldIds]);
  useEffect(() => { localStorage.setItem('pk:biomeLastBait',  JSON.stringify(biomeLastBait));  }, [biomeLastBait]);
  useEffect(() => { if (trainer) localStorage.setItem('pk:trainer', JSON.stringify(trainer)); }, [trainer]);

  // ── Sauvegarde immédiate à la fermeture de l'onglet ──────────────
  useEffect(() => {
    function saveNow() {
      localStorage.setItem('pk:elevage', JSON.stringify(elevageRef.current));
      localStorage.setItem('pk:inventory', JSON.stringify(inventoryRef.current));
    }
    window.addEventListener('beforeunload', saveNow);
    return () => window.removeEventListener('beforeunload', saveNow);
  }, []);

  // ── Heure du jeu ─────────────────────────────────────────────────
  useEffect(() => {
    const sync = () => setGameHour(new Date().getHours());
    const t = setInterval(sync, 60_000);
    return () => clearInterval(t);
  }, []);

  // ── lastTrustTick (récupération passive dans le ticker) ──────────
  const lastTrustTickRef = useRef<number>(Date.now());
  const lastFullEggToastRef = useRef<number>(0);
  useEffect(() => {
    const stored = loadLS('pk:lastTrustTick', () => Date.now());
    lastTrustTickRef.current = stored;
  }, []);

  // ── Récompense journalière ───────────────────────────────────────
  useEffect(() => {
    if (!trainer) return;
    const today = new Date().toISOString().slice(0, 10);
    const last = localStorage.getItem('pk:lastLoginDate');
    if (last === today) return;
    const yesterday = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
    const savedStreak = parseInt(localStorage.getItem('pk:loginStreak') ?? '0');
    const newStreak = last === yesterday ? Math.min(savedStreak + 1, 7) : 1;
    localStorage.setItem('pk:lastLoginDate', today);
    localStorage.setItem('pk:loginStreak', String(newStreak));
    const reward = DAILY_REWARDS[Math.min(newStreak - 1, 6)];
    setInventory(inv => ({
      balls: inv.balls.map(b =>
        b.id === reward.ball?.id ? { ...b, count: b.count + (reward.ball?.qty ?? 0) } : b
      ),
      resources: inv.resources.map(r => {
        if (r.id === 'stone') return { ...r, qty: r.qty + reward.stone };
        if (r.id === 'oran')  return { ...r, qty: r.qty + reward.oran };
        return r;
      }),
    }));
    // Defer until after all child contexts have subscribed to the bus
    setTimeout(() => eventBus.emit({ type: 'login', streak: newStreak }), 0);
    setDailyRewardInfo({ streak: newStreak, stone: reward.stone, oran: reward.oran, ball: reward.ball?.id, ballQty: reward.ball?.qty });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainer?.name]);

  // ── Ticker principal ─────────────────────────────────────────────
  // Boucle centrale du jeu : s'exécute toutes les TICK_MS (3s).
  // Ne lit que des refs pour éviter les stale closures, et NE DOIT PAS
  // appeler de setState sauf via les setters React (setElevage, setInventory…).
  // L'effet a `[]` pour ne tourner qu'une fois — les refs garantissent les données fraîches.
  useEffect(() => {
    const t = setInterval(() => {
      if (!trainerRef.current) return; // pas de dresseur → pas de tick

      const now          = Date.now();
      const curElevage   = elevageRef.current;
      const curInventory = inventoryRef.current;
      const curEggs      = eggsRef.current;

      // Expire active bait
      if (activeBaitRef.current && activeBaitRef.current.expiresAt <= now) {
        setActiveBait(null);
      }

      const primaryDrops: PendingDrop[] = [];
      const secondaryDrops: PendingDrop[] = [];
      const nextElevage = curElevage.map(e => {
        const isStarving = e.faim <= 0 || e.soif <= 0;

        // New happiness formula (V7)
        const f = e.faim * 100;
        const s = e.soif * 100;
        let bDelta: number;
        if (f > 70 && s > 70)               bDelta = 0.005 * TICK_SECS;
        else if (f > 40 && s > 40)          bDelta = 0;
        else if (e.faim <= 0 || e.soif <= 0) bDelta = -0.02  * TICK_SECS;
        else if (f < 20 || s < 20)          bDelta = -0.008 * TICK_SECS;
        else                                 bDelta = -0.003 * TICK_SECS;
        if (bDelta < 0 && f < 30 && s < 30) bDelta *= 1.5;
        const isTraumatised = e.traumatisedUntil ? now < e.traumatisedUntil : false;
        if (bDelta > 0 && isTraumatised) bDelta *= 0.5;
        const cushionActive = e.cushionUntil && e.cushionUntil > now;
        if (cushionActive && bDelta < 0) bDelta *= 0.5;
        const newBonheur = Math.max(0, Math.min(1, e.bonheur + bDelta));
        const newTraumatisedUntil = newBonheur < 0.1 && !e.traumatisedUntil
          ? now + 5 * 60 * 1000
          : e.traumatisedUntil;

        const decayMult   = techStateRef.current['EL-1'] === 'on' ? 0.7 : 1.0;
        const feederMult  = (e.feederUntil  && e.feederUntil  > now) ? 0.75 : 1.0;
        const watererMult = (e.watererUntil && e.watererUntil > now) ? (e.watererDecayMult ?? 0.40) : 1.0;
        const updated = {
          ...e,
          soif:    Math.max(0, e.soif    - DECAY.soif * decayMult * watererMult),
          faim:    Math.max(0, e.faim    - DECAY.faim * decayMult * feederMult),
          bonheur: newBonheur,
          traumatisedUntil: newTraumatisedUntil,
          sante: isStarving
            ? Math.max(0, e.sante - DECAY.sante)
            : Math.min(1, e.sante + TICK_SECS / (60 * 120)),
        };
        const nextT = e.drop.t - TICK_SECS;
        if (nextT <= 0) {
          const sp2 = POKEDEX.find(p => p.id === e.id);
          if (sp2 && e.drop.resourceId) {
            // Drop principal
            const baseQty  = DROP_QUANTITY_BY_RARITY[sp2.rarity];
            const qtyMult  = getDropQuantityModifier(e.bonheur);
            const rareMult = e.dropMultiplier ?? 1.0;
            const techBonus = techStateRef.current['EL-5'] === 'on' && e.bonheur >= 0.8 ? 1 : 0;
            const primaryQty = Math.max(1, Math.floor(baseQty * qtyMult * rareMult) + techBonus);
            primaryDrops.push({ resourceId: e.drop.resourceId, qty: primaryQty, pokemonId: e.id, nick: e.nick });
            // Drops secondaires
            for (const sec of rollSecondaryDrops(e.drop.resourceId, sp2.biomeId, sp2.rarity)) {
              secondaryDrops.push({ resourceId: sec.resource, qty: 1, pokemonId: e.id, nick: e.nick });
            }
          }
          const sp2r = sp2?.rarity ?? 'very_common';
          const baseMin    = DROP_BASE_MINUTES_BY_RARITY[sp2r];
          const timeMult   = getDropTimeModifier(e.bonheur);
          const sickPenalty = e.sante === 0 ? 10 : 1;
          const newT = baseMin * 60 * timeMult * sickPenalty;
          return { ...updated, drop: { ...e.drop, t: newT } };
        }
        return { ...updated, drop: { ...e.drop, t: nextT } };
      });
      const survivants = nextElevage.filter(e => e.sante > 0 || e.isStarter);
      setElevage(survivants);

      // Secondaires en premier → primaires en dernier → slice(-4) garde les primaires en priorité
      const allDrops = [...secondaryDrops, ...primaryDrops];
      if (allDrops.length > 0) {
        let nextResources = [...curInventory.resources];
        const newToasts: DropToast[] = [];
        const now2 = Date.now();
        for (const drop of allDrops) {
          eventBus.emit({ type: 'resource_harvested', resourceId: drop.resourceId as ResourceId, amount: drop.qty });
          const idx = nextResources.findIndex(r => r.id === drop.resourceId);
          if (idx >= 0) {
            nextResources[idx] = { ...nextResources[idx], qty: nextResources[idx].qty + drop.qty };
          } else {
            nextResources.push({ id: drop.resourceId, label: drop.resourceId, qty: drop.qty, icon: '✦', category: 'misc', description: '' });
          }
          const res = nextResources.find(r => r.id === drop.resourceId);
          if (res) {
            newToasts.push({
              id: now2 + Math.random(),
              icon: res.icon,
              name: res.label,
              qty: drop.qty,
              pokeName: drop.nick,
              pokemonId: drop.pokemonId,
              expiresAt: now2 + 3400,
            });
          }
        }
        setInventory({ ...curInventory, resources: nextResources });
        if (newToasts.length > 0) {
          setDropToasts(prev => [...prev, ...newToasts].slice(-4));
        }
      }

      // Nettoyer les toasts expirés (no-op si rien n'a expiré — même référence)
      setDropToasts(prev => {
        const filtered = prev.filter(t2 => Date.now() < t2.expiresAt);
        return filtered.length === prev.length ? prev : filtered;
      });

      if (curEggs.length > 0) {
        const cap = getPenCap(penExtensionsRef.current);
        const remainingEggs: Egg[] = [];
        const newEntries: ElevageEntry[] = [];
        let penSize = survivants.length;
        let warnedFull = false;
        for (const egg of curEggs) {
          if (now < egg.hatchAt) { remainingEggs.push(egg); continue; }
          // Resolve species (handle legacy eggs with speciesPool)
          const speciesId = egg.speciesId
            ?? egg.speciesPool?.[Math.floor(Math.random() * (egg.speciesPool?.length ?? 1))]
            ?? 0;
          if (!speciesId) { remainingEggs.push(egg); continue; }
          // Check pen capacity
          if (penSize >= cap) {
            if (!warnedFull && now - lastFullEggToastRef.current > HATCH_RETRY_DELAY_MS) {
              warnedFull = true;
              lastFullEggToastRef.current = now;
              setDropToasts(prev => [...prev, {
                id: now + Math.random(), icon: '🥚',
                name: 'Œuf prêt mais enclos plein !',
                qty: 0, pokeName: 'Libérez une place', expiresAt: now + 3400,
              }].slice(-4));
            }
            remainingEggs.push(egg);
            continue;
          }
          // Hatch
          const sp = POKEDEX.find(p => p.id === speciesId);
          if (!sp) { remainingEggs.push(egg); continue; }
          const rareLabel = egg.rareForm ? ' ✨ (forme rare !)' : '';
          setDropToasts(prev => [...prev, {
            id: now + Math.random(), icon: '🥚',
            name: `Œuf éclos : ${sp.name}${rareLabel}`,
            qty: 1, pokeName: 'Élevage', pokemonId: speciesId, expiresAt: now + 3400,
          }].slice(-4));
          eventBus.emit({ type: 'egg_hatched', pokemonId: speciesId, timestamp: now });
          newEntries.push({
            ...buildEntry(speciesId),
            capturedAt: now + newEntries.length,
            bonheur: BREED_CHILD_HAPPINESS,
            rareForm: egg.rareForm,
            dropMultiplier: egg.rareForm ? RARE_FORM_DROP_MULTIPLIER : 1.0,
          });
          gainXPImperative(xpFromCapture(sp?.rarity ?? 'common'), true);
          penSize++;
        }
        setEggs(remainingEggs);
        if (newEntries.length > 0) setElevage(prev => [...prev, ...newEntries]);
      }

      // Récupération passive de confiance biome (+1 toutes les 10 min)
      const nowMs = Date.now();
      if (nowMs - lastTrustTickRef.current >= 10 * 60 * 1000) {
        setBiomeTrust(prev => Object.fromEntries(
          Object.entries(prev).map(([id, trust]) => [id, Math.min(100, trust + 1)])
        ));
        lastTrustTickRef.current = nowMs;
        localStorage.setItem('pk:lastTrustTick', JSON.stringify(nowMs));
      }
    }, TICK_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Actions stables ───────────────────────────────────────────────
  // useCallback avec `[]` crée des fonctions dont la RÉFÉRENCE ne change jamais.
  // C'est important pour éviter de re-créer les pages entières à chaque tick.
  // Ces fonctions lisent les refs (pas le state) pour avoir les valeurs actuelles.

  const gainXPImperative = useCallback((amount: number, showToast = true) => {
    if (showToast && amount >= 8) {
      setDropToasts(prev => [...prev, {
        id: Date.now() + Math.random(), icon: '✨', name: 'XP', qty: amount, pokeName: '', expiresAt: Date.now() + 3400,
      }].slice(-4));
    }
    setTrainer(prev => {
      if (!prev) return prev;
      let { xp, level } = prev;
      xp += amount;
      const toNext = xpToNextLevel(level);
      if (xp >= toNext) {
        xp -= toNext;
        level += 1;
        eventBus.emit({ type: 'player_leveled_up', level });
      }
      return { ...prev, xp, level };
    });
  }, []);

  const addRes = useCallback((id: string, delta: number) => {
    setInventory(inv => ({
      ...inv,
      resources: inv.resources.some(r => r.id === id)
        ? inv.resources.map(r => r.id === id ? { ...r, qty: Math.max(0, r.qty + delta) } : r)
        : delta > 0
          ? [...inv.resources, { id, label: id, qty: delta, icon: '✦', category: 'misc', description: '' }]
          : inv.resources,
    }));
  }, []);

  const addBall = useCallback((id: string, delta: number) => {
    setInventory(inv => ({
      ...inv,
      balls: inv.balls.map(b => b.id === id ? { ...b, count: Math.max(0, b.count + delta) } : b),
    }));
  }, []);

  const getRes = useCallback((id: string): number => {
    return inventoryRef.current.resources.find(r => r.id === id)?.qty ?? 0;
  }, []);

  const getBall = useCallback((id: string): number => {
    return inventoryRef.current.balls.find(b => b.id === id)?.count ?? 0;
  }, []);

  const setTrapBait = useCallback((id: string | null, biomeId?: string) => {
    if (id === null) { setActiveBait(null); return; }
    const resource = inventoryRef.current.resources.find(r => r.id === id);
    if (!resource || resource.qty <= 0) return;
    addRes(id, -1);
    setActiveBait({ id, expiresAt: Date.now() + 30 * 60 * 1000 });
    if (biomeId && techStateRef.current['EX-6'] === 'on') {
      setBiomeLastBait(prev => ({ ...prev, [biomeId]: id }));
    }
  }, [addRes]);

  const login = useCallback((profile: { name: string; starter: number }) => {
    const t: Trainer = { name: profile.name, starter: profile.starter, xp: 0, level: 1 };
    ['pk:inventory','pk:elevage','pk:eggs','pk:activeBait',
     'pk:dexFound','pk:techState',
     'pk:penExtensions','pk:biomeTrust','pk:soldIds',
     'pk:capturedLegendaries','pk:biomesCompletedKnown','pk:biomeLastBait',
     'pk:quests.v1','pk:achievements.v1',
    ].forEach(k => localStorage.removeItem(k));
    localStorage.setItem('pk:trainer', JSON.stringify(t));
    eventBus.emit({ type: 'game_reset' });
    setTrainer(t);
    setWelcomedBack(false);
    setInventory({ balls: INITIAL_BALLS, resources: INITIAL_RESOURCES });
    setDexFound({});
    setTechState({ ...INITIAL_TECH_STATE });
    setPenExtensions(0);
    setBiomeTrust(Object.fromEntries(BIOMES.map(b => [b.id, 100])));
    setSoldIds([]);
    setActiveBait(null);
    setEggs([]);
    setCapturedLegendaries([]);
    setBiomesCompletedKnown([]);
    setBiomeLastBait({});
    setElevage([buildEntry(profile.starter, { isStarter: true })]);
  }, []);

  const logout = useCallback(() => {
    // Ne supprime pas les données — redirige juste vers l'écran d'accueil.
    // L'effacement complet se fait uniquement via resetGame().
    setWelcomedBack(true);
  }, []);

  const dismissWelcome = useCallback(() => { setWelcomedBack(false); }, []);

  const resetGame = useCallback(() => {
    ['pk:trainer','pk:inventory','pk:elevage','pk:eggs','pk:activeBait',
      'pk:dexFound','pk:techState',
      'pk:penCap','pk:penExtensions','pk:biomeTrust','pk:soldIds',
      'pk:capturedLegendaries','pk:biomesCompletedKnown','pk:biomeLastBait',
      'pk:lastLoginDate','pk:loginStreak',
      'pk:quests.v1','pk:achievements.v1',
    ].forEach(k => localStorage.removeItem(k));
    window.location.reload();
  }, []);

  const addToElevage = useCallback((pokemonId: number, opts?: { isStarter?: boolean; gender?: 'M' | 'F' | 'N' }): boolean => {
    const cap = getPenCap(penExtensionsRef.current);
    if (elevageRef.current.length >= cap) return false;
    const sp = POKEDEX.find(p => p.id === pokemonId);
    setDropToasts(prev => [...prev, {
      id: Date.now() + Math.random(), icon: '🧬', name: sp?.name ?? 'Pokémon', qty: 1, pokeName: 'Élevage', pokemonId: pokemonId, expiresAt: Date.now() + 3400,
    }].slice(-4));
    setElevage(prev => {
      if (prev.length >= getPenCap(penExtensionsRef.current)) return prev;
      return [...prev, buildEntry(pokemonId, opts)];
    });
    return true;
  }, []);

  const swapPokemon = useCallback((releaseAt: number, newPokemonId: number) => {
    setElevage(prev => {
      const filtered = prev.filter(e => e.capturedAt !== releaseAt);
      return [...filtered, buildEntry(newPokemonId)];
    });
  }, []);

  const sellPokemon = useCallback((capturedAt: number) => {
    const entry = elevageRef.current.find(e => e.capturedAt === capturedAt);
    if (!entry || entry.isStarter) return;
    const pokemon = POKEDEX.find(p => p.id === entry.id);
    const xpGain = xpFromSell(pokemon?.rarity ?? 'common');
    gainXPImperative(xpGain, false);
    setDropToasts(prev => [...prev, {
      id: Date.now() + Math.random(), icon: '💰', name: entry.nick, qty: 1,
      pokeName: `+${xpGain} XP`, pokemonId: entry.id, expiresAt: Date.now() + 3400,
    }].slice(-4));
    eventBus.emit({ type: 'pokemon_sold', pokemonId: entry.id });
    setSoldIds(prev => prev.includes(entry.id) ? prev : [...prev, entry.id]);
    setElevage(prev => prev.filter(e => e.capturedAt !== capturedAt));
  }, [gainXPImperative]);

  const tryBreed = useCallback((capturedAtA: number, capturedAtB: number): boolean => {
    if (techStateRef.current['EL-2'] !== 'on') return false;
    const a = elevageRef.current.find(e => e.capturedAt === capturedAtA);
    const b = elevageRef.current.find(e => e.capturedAt === capturedAtB);
    if (!a || !b) return false;
    // Same species required
    if (a.id !== b.id) return false;
    // Sterility check
    if (a.gender === 'N' || b.gender === 'N') return false;
    // Opposite genders required
    if (a.gender === b.gender) return false;
    // Health check
    if (a.sante <= 0 || b.sante <= 0) return false;
    // Happiness threshold: 50%
    if (a.bonheur < BREED_MIN_HAPPINESS || b.bonheur < BREED_MIN_HAPPINESS) return false;
    const now = Date.now();
    // Cooldown check (new field takes priority, fallback to lastLaidAt for old saves)
    const aCooldown = a.breedCooldownUntil ?? (a.lastLaidAt ? a.lastLaidAt + BREED_COOLDOWN_MS : 0);
    const bCooldown = b.breedCooldownUntil ?? (b.lastLaidAt ? b.lastLaidAt + BREED_COOLDOWN_MS : 0);
    if (aCooldown > now || bCooldown > now) return false;
    // Nid douillet: check inventory
    const hasNid = (inventoryRef.current.resources.find(r => r.id === 'nest')?.qty ?? 0) > 0;
    const cooldownMs = hasNid ? BREED_COOLDOWN_NID_MS : BREED_COOLDOWN_MS;
    const hatchDuration = techStateRef.current['EL-3'] === 'on' ? HATCH_DURATION_EL3_MS : HATCH_DURATION_MS;
    const isRare = techStateRef.current['EL-4'] === 'on' && Math.random() < RARE_FORM_PROBABILITY;
    const egg: Egg = {
      id: `egg-${now}-${Math.random().toString(36).slice(2)}`,
      speciesId: a.id,
      parentIds: [capturedAtA, capturedAtB],
      hatchAt: now + hatchDuration,
      createdAt: now,
      rareForm: isRare,
    };
    setEggs(prev => [...prev, egg]);
    setElevage(prev => prev.map(e =>
      (e.capturedAt === capturedAtA || e.capturedAt === capturedAtB)
        ? { ...e, breedCooldownUntil: now + cooldownMs }
        : e
    ));
    const sp = POKEDEX.find(p => p.id === a.id);
    setDropToasts(prev => [...prev, {
      id: now + Math.random(), icon: '🥚',
      name: `Œuf de ${sp?.name ?? '???'} créé !`,
      qty: 1, pokeName: 'Élevage', expiresAt: now + 3400,
    }].slice(-4));
    return true;
  }, []);

  const markSeen = useCallback((biomeId: string, pokemonId: number) => {
    setDexFound(prev => {
      const cur = prev[biomeId] ?? [];
      if (cur.includes(pokemonId)) return prev;
      const updated = [...cur, pokemonId];
      const biome = BIOMES.find(b => b.id === biomeId);
      if (biome && updated.length === biome.dex.length) gainXPImperative(50, false);
      return { ...prev, [biomeId]: updated };
    });
  }, [gainXPImperative]);

  const markSeenEverywhere = useCallback((pokemonId: number) => {
    setDexFound(prev => {
      const next = { ...prev };
      for (const biome of BIOMES) {
        if (!biome.dex.includes(pokemonId)) continue;
        const cur = prev[biome.id] ?? [];
        if (cur.includes(pokemonId)) continue;
        const updated = [...cur, pokemonId];
        if (updated.length === biome.dex.length) gainXPImperative(50, false);
        next[biome.id] = updated;
      }
      return next;
    });
  }, [gainXPImperative]);

  const getTechState = useCallback((id: string): string => {
    return techStateRef.current[id] ?? 'lock';
  }, []);

  const unlockTech = useCallback((nodeId: string) => {
    const node = TECH_NODES.find(n => n.id === nodeId);
    if (!node || techStateRef.current[nodeId] !== 'avail') return;
    // Compute available points from refs (avoids stale closure)
    const capturedSet = new Set([...elevageRef.current.map(e => e.id), ...soldIdsRef.current]);
    const sources = computeTechPointsSources(
      trainerRef.current?.level ?? 0,
      [...capturedSet],
      [],
      {},
      capturedLegendariesRef.current,
    );
    const spent = TECH_NODES.filter(n => techStateRef.current[n.id] === 'on').reduce((s, n) => s + n.cost, 0);
    const available = Math.max(0, sources.total - spent);
    if (available < node.cost) return;
    eventBus.emit({ type: 'tech_unlocked', nodeId });
    if (node.unlocksbiome) {
      eventBus.emit({ type: 'biome_unlocked', biomeId: node.unlocksbiome as BiomeId });
    }
    setTechState(prev => {
      const next = { ...prev, [nodeId]: 'on' };
      TECH_NODES.forEach(n => {
        if (n.requires.every(r => next[r] === 'on') && prev[n.id] === 'lock') {
          next[n.id] = 'avail';
        }
      });
      return next;
    });
  }, []);

  const nextPenCost = useCallback((): PenCost => {
    const cur = penExtensionsRef.current;
    if (cur >= PEN_MAX_EXTENSIONS) return { stone: 0, nut: 0, silk: 0 };
    const ext = PEN_EXTENSIONS[cur];
    const discount = techStateRef.current['EL-7'] === 'on' ? 0.7 : 1.0;
    return {
      stone: Math.ceil(ext.cost.stone * discount),
      nut:   Math.ceil(ext.cost.nut   * discount),
      silk:  Math.ceil(ext.cost.silk  * discount),
    };
  }, []);

  const extendPen = useCallback((): boolean => {
    const cur = penExtensionsRef.current;
    if (cur >= PEN_MAX_EXTENSIONS) return false;
    const ext = PEN_EXTENSIONS[cur];
    if ((trainerRef.current?.level ?? 0) < ext.minTrainerLevel) return false;
    const cost = nextPenCost();
    if (getRes('stone') < cost.stone) return false;
    if (getRes('nut')   < cost.nut)   return false;
    if (getRes('silk')  < cost.silk)  return false;
    addRes('stone', -cost.stone);
    addRes('nut',   -cost.nut);
    addRes('silk',  -cost.silk);
    setPenExtensions(p => p + 1);
    return true;
  }, [nextPenCost, getRes, addRes]);

  const gainXP = useCallback((amount: number) => { gainXPImperative(amount); }, [gainXPImperative]);

  const dismissDailyReward = useCallback(() => { setDailyRewardInfo(null); }, []);
  const clearDropToasts = useCallback(() => { setDropToasts([]); }, []);

  const capturedSpecies = useMemo(
    () => [...new Set([...elevage.map(e => e.id), ...soldIds])],
    [elevage, soldIds]
  );
  const getCapturedSpecies = useCallback((): number[] => capturedSpecies, [capturedSpecies]);

  const feedAll = useCallback(() => {
    const oranCount  = getRes('oran');
    const viandeCount = getRes('viande');
    if (oranCount === 0 && viandeCount === 0) return;
    const curElevage = elevageRef.current;
    const hungry = curElevage
      .map((e, i) => ({ e, i }))
      .filter(x => x.e.faim < 0.95)
      .sort((a, b) => a.e.faim - b.e.faim);
    if (hungry.length === 0) return;
    // viande first, then oran for the rest
    const usedViande = Math.min(hungry.length, viandeCount);
    const usedOran   = Math.min(hungry.length - usedViande, oranCount);
    if (usedOran === 0 && usedViande === 0) return;
    const fedViande  = new Set(hungry.slice(0, usedViande).map(x => x.i));
    const fedOran    = new Set(hungry.slice(usedViande, usedViande + usedOran).map(x => x.i));
    if (usedViande > 0) addRes('viande', -usedViande);
    if (usedOran   > 0) addRes('oran',   -usedOran);
    hungry.slice(0, usedViande + usedOran).forEach(({ e }) => {
      eventBus.emit({ type: 'pokemon_fed', pokemonId: e.id, count: 1 });
    });
    setElevage(prev => prev.map((e, i) => {
      if (fedViande.has(i)) return { ...e, faim: Math.min(1, e.faim + 0.6)  };
      if (fedOran.has(i))   return { ...e, faim: Math.min(1, e.faim + 0.45) };
      return e;
    }));
  }, [getRes, addRes]);

  const waterAll = useCallback(() => {
    const waterCount = getRes('water');
    if (waterCount === 0) return;
    const curElevage = elevageRef.current;
    const thirsty = curElevage
      .map((e, i) => ({ e, i }))
      .filter(x => x.e.soif < 0.95)
      .sort((a, b) => a.e.soif - b.e.soif);
    const used = Math.min(thirsty.length, waterCount);
    if (used === 0) return;
    const toWater = new Set(thirsty.slice(0, used).map(x => x.i));
    addRes('water', -used);
    thirsty.slice(0, used).forEach(({ e }) => {
      eventBus.emit({ type: 'pokemon_watered', pokemonId: e.id, count: 1 });
    });
    setElevage(prev => prev.map((e, i) =>
      toWater.has(i) ? { ...e, soif: Math.min(1, e.soif + 0.5) } : e
    ));
  }, [getRes, addRes]);

  const feedOne = useCallback((idx: number) => {
    if (getRes('oran') === 0) return;
    const e = elevageRef.current[idx];
    if (!e || e.faim >= 0.95) return;
    addRes('oran', -1);
    eventBus.emit({ type: 'pokemon_fed', pokemonId: e.id, count: 1 });
    setElevage(prev => prev.map((e2, i) =>
      i === idx ? { ...e2, faim: Math.min(1, e2.faim + 0.45) } : e2
    ));
  }, [getRes, addRes]);

  const waterOne = useCallback((idx: number) => {
    if (getRes('water') === 0) return;
    const e = elevageRef.current[idx];
    if (!e || e.soif >= 0.95) return;
    addRes('water', -1);
    eventBus.emit({ type: 'pokemon_watered', pokemonId: e.id, count: 1 });
    setElevage(prev => prev.map((e2, i) =>
      i === idx ? { ...e2, soif: Math.min(1, e2.soif + 0.5) } : e2
    ));
  }, [getRes, addRes]);

  const feedMeat = useCallback((idx: number) => {
    const e = elevageRef.current[idx];
    if (!e || e.faim >= 0.95) return;
    addRes('viande', -1);
    eventBus.emit({ type: 'pokemon_fed', pokemonId: e.id, count: 1 });
    setElevage(prev => prev.map((e2, i) =>
      i === idx ? { ...e2, faim: Math.min(1, e2.faim + 0.6) } : e2
    ));
  }, [addRes]);

  const installItem = useCallback((capturedAt: number, itemId: 'feeder' | 'waterer' | 'wat2' | 'cushion'): boolean => {
    if ((inventoryRef.current.resources.find(r => r.id === itemId)?.qty ?? 0) <= 0) return false;
    const isWaterer = itemId === 'waterer' || itemId === 'wat2';
    const duration = itemId === 'cushion' ? CUSHION_DURATION_MS
      : isWaterer ? WATERER_DURATION_MS
      : FEEDER_DURATION_MS;
    const watDecayMult = itemId === 'waterer' ? 0.70 : 0.40;
    const expiresAt = Date.now() + duration;
    addRes(itemId, -1);
    setElevage(prev => prev.map(e => {
      if (e.capturedAt !== capturedAt) return e;
      return {
        ...e,
        feederUntil:      itemId === 'feeder'  ? expiresAt : e.feederUntil,
        watererUntil:     isWaterer            ? expiresAt : e.watererUntil,
        watererDecayMult: isWaterer            ? watDecayMult : e.watererDecayMult,
        cushionUntil:     itemId === 'cushion' ? expiresAt : e.cushionUntil,
      };
    }));
    return true;
  }, [addRes]);

  const hatchEggManual = useCallback((eggId: string): 'ok' | 'full' | 'error' => {
    const egg = eggsRef.current.find(e => e.id === eggId);
    if (!egg || egg.hatchAt > Date.now()) return 'error';
    const cap = getPenCap(penExtensionsRef.current);
    if (elevageRef.current.length >= cap) return 'full';
    const speciesId = egg.speciesId ?? egg.speciesPool?.[0] ?? 0;
    if (!speciesId) return 'error';
    const sp = POKEDEX.find(p => p.id === speciesId);
    if (!sp) return 'error';
    const now = Date.now();
    const rareLabel = egg.rareForm ? ' ✨ (forme rare !)' : '';
    setDropToasts(prev => [...prev, {
      id: now + Math.random(), icon: '🥚',
      name: `Œuf éclos : ${sp.name}${rareLabel}`,
      qty: 1, pokeName: 'Élevage', pokemonId: speciesId, expiresAt: now + 3400,
    }].slice(-4));
    eventBus.emit({ type: 'egg_hatched', pokemonId: speciesId, timestamp: now });
    setEggs(prev => prev.filter(e => e.id !== eggId));
    setElevage(prev => [...prev, {
      ...buildEntry(speciesId),
      bonheur: BREED_CHILD_HAPPINESS,
      rareForm: egg.rareForm,
      dropMultiplier: egg.rareForm ? RARE_FORM_DROP_MULTIPLIER : 1.0,
    }]);
    gainXPImperative(xpFromCapture(sp.rarity), true);
    return 'ok';
  }, [gainXPImperative]);

  const craft = useCallback((recipe: Recipe): boolean => {
    const cr2Active = techStateRef.current['CR-2'] === 'on';
    const cr6Active = techStateRef.current['CR-6'] === 'on';
    const effIngredients = getEffectiveIngredients(recipe, cr2Active);
    const effOutput = getEffectiveOutput(recipe, cr6Active);
    for (const { id, qty } of effIngredients) {
      if (getRes(id) < qty) return false;
    }
    for (const { id, qty } of effIngredients) addRes(id, -qty);
    if (recipe.category === 'ball') addBall(effOutput.id, effOutput.qty);
    else addRes(effOutput.id, effOutput.qty);
    if (recipe.category !== 'trap' && recipe.category !== 'utility') {
      eventBus.emit({
        type: 'item_crafted',
        recipeId: recipe.id,
        category: recipe.category as 'bait' | 'ball' | 'elevage',
        outputQty: effOutput.qty,
      });
    }
    const totalIngredients = effIngredients.reduce((sum, i) => sum + i.qty, 0);
    const xpGain = Math.max(1, Math.floor(totalIngredients * 0.5));
    gainXPImperative(xpGain, true);
    const outRes = INITIAL_RESOURCES.find(r => r.id === effOutput.id);
    setDropToasts(prev => [...prev, {
      id: Date.now() + Math.random(),
      icon: outRes?.icon ?? '⚗️',
      name: outRes?.label ?? effOutput.id,
      qty: effOutput.qty,
      pokeName: `+${xpGain} XP`,
      expiresAt: Date.now() + 3400,
    }].slice(-4));
    return true;
  }, [getRes, addRes, addBall, gainXPImperative]);

  const recordCapture = useCallback((
    pokemonId: number, biomeId: string, ballId: string, weather: string, timestamp: number,
  ) => {
    eventBus.emit({
      type: 'pokemon_captured',
      pokemonId, biomeId: biomeId as BiomeId,
      ballId: ballId as import('./quests/types').BallId,
      weather: weather as import('./quests/types').Weather,
      timestamp,
    });
    // Legendary tracking
    if (LEGENDARY_IDS.includes(pokemonId)) {
      setCapturedLegendaries(prev => prev.includes(pokemonId) ? prev : [...prev, pokemonId]);
    }
    // Biome completion bonus (+200 XP, once per biome)
    const biome = BIOMES.find(b => b.id === biomeId);
    if (biome) {
      const capturedSet = new Set([...elevageRef.current.map(e => e.id), ...soldIdsRef.current, pokemonId]);
      if (biome.dex.every(id => capturedSet.has(id))) {
        setBiomesCompletedKnown(prev => {
          if (prev.includes(biomeId)) return prev;
          gainXPImperative(200, true);
          return [...prev, biomeId];
        });
      }
    }
  }, [gainXPImperative]);

  const decreaseBiomeTrust = useCallback((biomeId: string, amount = 5) => {
    const finalAmount = techStateRef.current['EX-5'] === 'on' ? Math.ceil(amount * 0.5) : amount;
    setBiomeTrust(prev => ({
      ...prev,
      [biomeId]: Math.max(0, (prev[biomeId] ?? 100) - finalAmount),
    }));
  }, []);

  const increaseBiomeTrust = useCallback((biomeId: string, amount = 5) => {
    setBiomeTrust(prev => ({
      ...prev,
      [biomeId]: Math.min(100, (prev[biomeId] ?? 100) + amount),
    }));
  }, []);

  const trapBait = activeBait && activeBait.expiresAt > Date.now() ? activeBait.id : null;

  // techPoints : calculé depuis le niveau + biomes + pokédex + légendaires, moins les techs débloquées
  const techPointsSources = useMemo((): TechPointsSources =>
    computeTechPointsSources(
      trainer?.level ?? 0,
      elevage.map(e => e.id),
      soldIds,
      dexFound,
      capturedLegendaries,
    ),
  [trainer, elevage, soldIds, dexFound, capturedLegendaries]);

  const techPointsSpent = useMemo(() =>
    TECH_NODES.filter(n => techState[n.id] === 'on').reduce((s, n) => s + n.cost, 0),
  [techState]);

  const techPoints = Math.max(0, techPointsSources.total - techPointsSpent);

  // useMemo : le context value ne change de référence que si une donnée d'état change réellement
  const ctxValue = useMemo(() => ({
    trainer, welcomedBack, inventory, elevage, eggs,
    trapBait, dexFound, techPoints, techPointsSources,
    penExtensions, penCap, gameHour, biomeTrust,
    activeBait, dropToasts, dailyRewardInfo, biomeLastBait,
    setTrapBait, login, logout, dismissWelcome, resetGame,
    addRes, addBall, getRes, getBall,
    feedAll, waterAll, feedOne, waterOne, feedMeat, craft,
    addToElevage, swapPokemon, sellPokemon, tryBreed, hatchEggManual,
    markSeen, markSeenEverywhere,
    unlockTech, getTechState,
    extendPen, nextPenCost, gainXP, installItem, xpFromCapture, xpFromSell,
    decreaseBiomeTrust, increaseBiomeTrust, getCapturedSpecies, recordCapture,
    dismissDailyReward, clearDropToasts,
  }), [
    trainer, welcomedBack, inventory, elevage, eggs,
    trapBait, dexFound, techPoints, techPointsSources,
    penExtensions, penCap, gameHour, biomeTrust,
    activeBait, dropToasts, dailyRewardInfo, biomeLastBait,
    setTrapBait, login, logout, dismissWelcome, resetGame,
    addRes, addBall, getRes, getBall,
    feedAll, waterAll, feedOne, waterOne, feedMeat, craft,
    addToElevage, swapPokemon, sellPokemon, tryBreed, hatchEggManual,
    markSeen, markSeenEverywhere,
    unlockTech, getTechState,
    extendPen, nextPenCost, gainXP, installItem, xpFromCapture, xpFromSell,
    decreaseBiomeTrust, increaseBiomeTrust, getCapturedSpecies, recordCapture,
    dismissDailyReward, clearDropToasts,
  ]);

  return (
    <GameCtx.Provider value={ctxValue}>
      {children}
    </GameCtx.Provider>
  );
}
