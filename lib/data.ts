/**
 * data.ts — Toutes les données statiques du jeu
 *
 * Ce fichier contient : types TypeScript, constantes de gameplay, et les
 * 151 Pokémon Gen 1. Aucune logique dynamique ici — c'est de la data pure.
 *
 * Structure :
 *  - Types (PokemonEntry, ElevageEntry, Egg, Recipe, TechNode…)
 *  - Tables de production (drop, rareté)
 *  - POKEDEX     : 151 Pokémon avec leur biome et ressource droppée
 *  - BIOMES      : 10 biomes avec leur liste de Pokémon
 *  - RECIPES     : recettes de craft
 *  - TECH_NODES  : arbre de technologies (23 nœuds)
 *  - INITIAL_*   : états de départ (inventaire vide, élevage vide…)
 *  - Helpers     : sprite(), assignGender(), getSpawnProbabilities()…
 */

// ── Types principaux ─────────────────────────────────────────────────

export type PokemonEntry = {
  id: number;
  name: string;
  types: string[];
  captureRate: number;
  capture: number;        // alias de captureRate (pour compatibilité)
  rarity: 'very_common' | 'common' | 'uncommon' | 'rare' | 'very_rare' | 'legendary';
  biomeId: string;        // biome d'apparition principal
  dropResource: string;   // ressource produite quand en élevage
  habitat: string;
  spawnWeight?: number;   // poids de spawn pour les légendaires (défaut: 1.0)
};

export type Rarity = PokemonEntry['rarity'];

export type Biome = {
  id: string;
  label: string;
  weathers: string[];
  types: string[];
  optimalHour: [number, number];
  spawnRate: string;
  unlockLevel: number;
  dex: number[];
};

export type Resource = {
  id: string;
  label: string;
  qty: number;
  icon: string;
  category: string;
  description: string;
};

export type Ball = {
  id: string;
  name: string;
  count: number;
  mult: number | string;
  color: string;
  note?: string;
};

// Un Pokémon dans l'enclos. Toutes les stats sont normalisées entre 0 et 1.
// capturedAt sert d'identifiant unique (timestamp en ms à la capture).
export type ElevageEntry = {
  id: number;           // Pokédex ID (ex: 25 = Pikachu)
  nick: string;         // nom affiché (copie de PokemonEntry.name)
  faim: number;         // 0 (vide) → 1 (plein)
  soif: number;
  bonheur: number;      // influence la quantité et la fréquence des drops
  sante: number;        // tombe si faim=0 ET soif=0 ; mort (sauf starter) à 0
  capturedAt?: number;  // timestamp unique utilisé comme clé d'identification
  gender?: 'M' | 'F' | 'N';  // N = stérile (légendaires)
  isStarter?: boolean;        // le starter ne peut pas mourir ni être vendu
  lastLaidAt?: number;        // legacy — remplacé par breedCooldownUntil
  breedCooldownUntil?: number;// timestamp de fin du cooldown de reproduction
  traumatisedUntil?: number;  // si bonheur < 10% pendant trop longtemps, bonus de bonheur divisé par 2
  rareForm?: boolean;         // forme rare (shiny) — 5% de chance à l'éclosion avec EL-4
  dropMultiplier?: number;    // multiplicateur de quantité droppée (1.5 pour forme rare)
  feederUntil?: number;       // timestamp d'expiration de la mangeoire installée
  watererUntil?: number;      // timestamp d'expiration de l'abreuvoir installé
  watererDecayMult?: number;  // 0.70 (basique) ou 0.40 (amélioré) — ralentit la soif
  cushionUntil?: number;      // timestamp d'expiration du coussin (ralentit la perte de bonheur)
  drop: {
    name: string;       // label de la ressource
    icon: string;
    t: number;          // compteur en secondes avant le prochain drop (décrémenté par le ticker)
    resourceId?: string;
  };
};

// ── Constantes de gameplay ────────────────────────────────────────────

// Durée des équipements installables sur un Pokémon (tous 24h)
export const FEEDER_DURATION_MS  = 24 * 60 * 60 * 1000;
export const WATERER_DURATION_MS = 24 * 60 * 60 * 1000;
export const CUSHION_DURATION_MS = 24 * 60 * 60 * 1000;

// Un œuf en attente d'éclosion. Créé par tryBreed() dans game-context.tsx.
// hatchAt est un timestamp : l'œuf éclot quand Date.now() >= hatchAt.
export type Egg = {
  id: string;                   // identifiant unique (timestamp + random)
  speciesId: number;            // espèce qui éclotra
  parentIds: [number, number];  // capturedAt des deux parents
  hatchAt: number;              // timestamp d'éclosion (2h, ou 1h avec EL-3)
  createdAt: number;
  rareForm: boolean;            // forme rare pré-déterminée à la création (EL-4)
  // Champs legacy (anciennes sauvegardes avant la refonte de reproduction)
  speciesPool?: number[];
  laidAt?: number;
};

export type Ingredient = { id: string; qty: number };

export type Recipe = {
  id: string;
  label: string;
  category: 'bait' | 'ball' | 'elevage' | 'trap' | 'utility';
  unlockedBy: string | null;
  ingredients: Ingredient[];
  output: { id: string; qty: number };
  effect: string;
  description?: string;
};

// ── Arbre de Technologies ─────────────────────────────────────────────
// 23 nœuds répartis en 4 branches. Chaque nœud a un coût en points de tech
// et des prérequis. Le state de chaque nœud est 'lock' | 'avail' | 'on'
// et est géré dans game-context.tsx (techState + techStateRef).

export type TechId =
  | 'EX-1' | 'EX-2' | 'EX-3' | 'EX-4' | 'EX-5' | 'EX-6'   // Exploration
  | 'EL-1' | 'EL-2' | 'EL-3' | 'EL-4' | 'EL-5' | 'EL-7'   // Élevage
  | 'CA-1' | 'CA-2' | 'CA-3' | 'CA-4' | 'CA-5'              // Capture
  | 'CR-1' | 'CR-2' | 'CR-3' | 'CR-4' | 'CR-5' | 'CR-6';   // Craft

export type TechBranch = 'exploration' | 'elevage' | 'capture' | 'craft';

export type TechNode = {
  id: TechId;
  branch: TechBranch;
  tier: 1 | 2 | 3;       // palier visuel dans l'arbre
  cost: number;           // points de tech requis pour déverrouiller
  label: string;
  description: string;    // description de l'effet en jeu
  requires: TechId[];     // nœuds prérequis (tous doivent être 'on')
  x: number;              // position % sur le canvas SVG (0–100)
  y: number;
  unlocksbiome?: string;  // si défini, débloque ce biome quand on active le nœud
};

export type Trainer = {
  name: string;
  starter: number;
  xp: number;
  level: number;
};

// ── Tables de production par rareté ──────────────────────────────────

export const DROP_QUANTITY_BY_RARITY: Record<PokemonEntry['rarity'], number> = {
  very_common: 1,
  common:      1,
  uncommon:    2,
  rare:        3,
  very_rare:   4,
  legendary:   5,
};

export const DROP_BASE_MINUTES_BY_RARITY: Record<PokemonEntry['rarity'], number> = {
  very_common:  5,
  common:       6,
  uncommon:     8,
  rare:        10,
  very_rare:   13,
  legendary:   15,
};

// ── POKÉDEX Gen 1 (151) ──────────────────────────────────────────────
export const POKEDEX: PokemonEntry[] = [
  {id:1,  name:'Bulbizarre',  types:['grass','poison'],       habitat:'grassland',   captureRate:45,  capture:45,  rarity:'uncommon',    biomeId:'forest',   dropResource:'leaf'},
  {id:2,  name:'Herbizarre',  types:['grass','poison'],       habitat:'grassland',   captureRate:45,  capture:45,  rarity:'uncommon',    biomeId:'forest',   dropResource:'leaf'},
  {id:3,  name:'Florizarre',  types:['grass','poison'],       habitat:'grassland',   captureRate:45,  capture:45,  rarity:'rare',        biomeId:'meadow',   dropResource:'nectar'},
  {id:4,  name:'Salamèche',   types:['fire'],                 habitat:'mountain',    captureRate:45,  capture:45,  rarity:'uncommon',    biomeId:'volcano',  dropResource:'ember'},
  {id:5,  name:'Reptincel',   types:['fire'],                 habitat:'mountain',    captureRate:45,  capture:45,  rarity:'uncommon',    biomeId:'volcano',  dropResource:'ember'},
  {id:6,  name:'Dracaufeu',   types:['fire','flying'],        habitat:'mountain',    captureRate:45,  capture:45,  rarity:'rare',        biomeId:'mountain', dropResource:'ember'},
  {id:7,  name:'Carapuce',    types:['water'],                habitat:'waters-edge', captureRate:45,  capture:45,  rarity:'uncommon',    biomeId:'shore',    dropResource:'water'},
  {id:8,  name:'Carabaffe',   types:['water'],                habitat:'waters-edge', captureRate:45,  capture:45,  rarity:'uncommon',    biomeId:'coast',    dropResource:'water'},
  {id:9,  name:'Tortank',     types:['water'],                habitat:'waters-edge', captureRate:45,  capture:45,  rarity:'rare',        biomeId:'coast',    dropResource:'shell'},
  {id:10, name:'Caterpie',    types:['bug'],                  habitat:'forest',      captureRate:255, capture:255, rarity:'very_common', biomeId:'forest',   dropResource:'silk'},
  {id:11, name:'Chrysacier',  types:['bug'],                  habitat:'forest',      captureRate:120, capture:120, rarity:'common',      biomeId:'forest',   dropResource:'silk'},
  {id:12, name:'Papilusion',  types:['bug','flying'],         habitat:'forest',      captureRate:45,  capture:45,  rarity:'uncommon',    biomeId:'prairie',  dropResource:'feather'},
  {id:13, name:'Aspicot',     types:['bug','poison'],         habitat:'forest',      captureRate:255, capture:255, rarity:'very_common', biomeId:'swamp',    dropResource:'silk'},
  {id:14, name:'Coconfort',   types:['bug','poison'],         habitat:'forest',      captureRate:120, capture:120, rarity:'common',      biomeId:'swamp',    dropResource:'silk'},
  {id:15, name:'Dardargnan',  types:['bug','poison'],         habitat:'forest',      captureRate:45,  capture:45,  rarity:'uncommon',    biomeId:'forest',   dropResource:'ecto'},
  {id:16, name:'Roucool',     types:['normal','flying'],      habitat:'grassland',   captureRate:255, capture:255, rarity:'very_common', biomeId:'prairie',  dropResource:'feather'},
  {id:17, name:'Roucoups',    types:['normal','flying'],      habitat:'grassland',   captureRate:120, capture:120, rarity:'common',      biomeId:'prairie',  dropResource:'feather'},
  {id:18, name:'Roucarnage',  types:['normal','flying'],      habitat:'grassland',   captureRate:45,  capture:45,  rarity:'uncommon',    biomeId:'meadow',   dropResource:'feather'},
  {id:19, name:'Rattata',     types:['normal'],               habitat:'grassland',   captureRate:255, capture:255, rarity:'very_common', biomeId:'prairie',  dropResource:'viande'},
  {id:20, name:'Rattatac',    types:['normal'],               habitat:'grassland',   captureRate:127, capture:127, rarity:'common',      biomeId:'forest',   dropResource:'viande'},
  {id:21, name:'Piaf',        types:['normal','flying'],      habitat:'grassland',   captureRate:255, capture:255, rarity:'very_common', biomeId:'prairie',  dropResource:'feather'},
  {id:22, name:'Rapasdepic',  types:['normal','flying'],      habitat:'grassland',   captureRate:90,  capture:90,  rarity:'common',      biomeId:'mountain', dropResource:'feather'},
  {id:23, name:'Abo',         types:['poison'],               habitat:'grassland',   captureRate:255, capture:255, rarity:'common',      biomeId:'prairie',  dropResource:'ecto'},
  {id:24, name:'Arbok',       types:['poison'],               habitat:'grassland',   captureRate:90,  capture:90,  rarity:'uncommon',    biomeId:'swamp',    dropResource:'ecto'},
  {id:25, name:'Pikachu',     types:['electric'],             habitat:'forest',      captureRate:190, capture:190, rarity:'common',      biomeId:'prairie',  dropResource:'spark'},
  {id:26, name:'Raichu',      types:['electric'],             habitat:'grassland',   captureRate:75,  capture:75,  rarity:'uncommon',    biomeId:'meadow',   dropResource:'spark'},
  {id:27, name:'Sabelette',   types:['ground'],               habitat:'rough-terrain',captureRate:255,capture:255, rarity:'uncommon',    biomeId:'prairie',  dropResource:'stone'},
  {id:28, name:'Sablaireau',  types:['ground'],               habitat:'rough-terrain',captureRate:90, capture:90,  rarity:'uncommon',    biomeId:'cave',     dropResource:'stone'},
  {id:29, name:'Nidoran-F',   types:['poison'],               habitat:'grassland',   captureRate:235, capture:235, rarity:'common',      biomeId:'prairie',  dropResource:'ecto'},
  {id:30, name:'Nidorina',    types:['poison'],               habitat:'grassland',   captureRate:120, capture:120, rarity:'common',      biomeId:'prairie',  dropResource:'ecto'},
  {id:31, name:'Nidoqueen',   types:['poison','ground'],      habitat:'grassland',   captureRate:45,  capture:45,  rarity:'rare',        biomeId:'meadow',   dropResource:'stone'},
  {id:32, name:'Nidoran-M',   types:['poison'],               habitat:'grassland',   captureRate:235, capture:235, rarity:'common',      biomeId:'prairie',  dropResource:'ecto'},
  {id:33, name:'Nidorino',    types:['poison'],               habitat:'grassland',   captureRate:120, capture:120, rarity:'common',      biomeId:'prairie',  dropResource:'ecto'},
  {id:34, name:'Nidoking',    types:['poison','ground'],      habitat:'grassland',   captureRate:45,  capture:45,  rarity:'rare',        biomeId:'meadow',   dropResource:'stone'},
  {id:35, name:'Mélofée',     types:['fairy'],                habitat:'grassland',   captureRate:150, capture:150, rarity:'common',      biomeId:'prairie',  dropResource:'nectar'},
  {id:36, name:'Mélodelfe',   types:['fairy'],                habitat:'grassland',   captureRate:25,  capture:25,  rarity:'uncommon',    biomeId:'meadow',   dropResource:'nectar'},
  {id:37, name:'Goupix',      types:['fire'],                 habitat:'grassland',   captureRate:190, capture:190, rarity:'common',      biomeId:'volcano',  dropResource:'ember'},
  {id:38, name:'Feunard',     types:['fire'],                 habitat:'grassland',   captureRate:75,  capture:75,  rarity:'uncommon',    biomeId:'volcano',  dropResource:'ember'},
  {id:39, name:'Rondoudou',   types:['normal','fairy'],       habitat:'grassland',   captureRate:170, capture:170, rarity:'common',      biomeId:'prairie',  dropResource:'milk'},
  {id:40, name:'Grodoudou',   types:['normal','fairy'],       habitat:'grassland',   captureRate:50,  capture:50,  rarity:'uncommon',    biomeId:'meadow',   dropResource:'milk'},
  {id:41, name:'Nosferapti',  types:['poison','flying'],      habitat:'cave',        captureRate:255, capture:255, rarity:'very_common', biomeId:'cave',     dropResource:'ecto'},
  {id:42, name:'Nosféralto',  types:['poison','flying'],      habitat:'cave',        captureRate:90,  capture:90,  rarity:'common',      biomeId:'ruins',    dropResource:'ecto'},
  {id:43, name:'Mystherbe',   types:['grass','poison'],       habitat:'grassland',   captureRate:190, capture:190, rarity:'common',      biomeId:'prairie',  dropResource:'leaf'},
  {id:44, name:'Ortide',      types:['grass','poison'],       habitat:'grassland',   captureRate:120, capture:120, rarity:'common',      biomeId:'prairie',  dropResource:'leaf'},
  {id:45, name:'Rafflesia',   types:['grass','poison'],       habitat:'grassland',   captureRate:45,  capture:45,  rarity:'rare',        biomeId:'meadow',    dropResource:'nectar'},
  {id:46, name:'Paras',       types:['bug','grass'],          habitat:'forest',      captureRate:190, capture:190, rarity:'common',      biomeId:'forest',   dropResource:'mushroom'},
  {id:47, name:'Parasect',    types:['bug','grass'],          habitat:'forest',      captureRate:75,  capture:75,  rarity:'uncommon',    biomeId:'cave',     dropResource:'mushroom'},
  {id:48, name:'Mimitoss',    types:['bug','poison'],         habitat:'grassland',   captureRate:190, capture:190, rarity:'common',      biomeId:'prairie',  dropResource:'ecto'},
  {id:49, name:'Aéromite',    types:['bug','poison'],         habitat:'grassland',   captureRate:75,  capture:75,  rarity:'uncommon',    biomeId:'cave',     dropResource:'silk'},
  {id:50, name:'Taupiqueur',  types:['ground'],               habitat:'grassland',   captureRate:255, capture:255, rarity:'common',      biomeId:'cave',     dropResource:'stone'},
  {id:51, name:'Triopikeur',  types:['ground'],               habitat:'grassland',   captureRate:50,  capture:50,  rarity:'common',      biomeId:'cave',     dropResource:'stone'},
  {id:52, name:'Miaouss',     types:['normal'],               habitat:'urban',       captureRate:255, capture:255, rarity:'common',      biomeId:'prairie',  dropResource:'viande'},
  {id:53, name:'Persian',     types:['normal'],               habitat:'urban',       captureRate:90,  capture:90,  rarity:'uncommon',    biomeId:'meadow',   dropResource:'viande'},
  {id:54, name:'Psykokwak',   types:['water'],                habitat:'waters-edge', captureRate:190, capture:190, rarity:'common',      biomeId:'swamp',    dropResource:'water'},
  {id:55, name:'Akwakwak',    types:['water'],                habitat:'waters-edge', captureRate:75,  capture:75,  rarity:'uncommon',    biomeId:'coast',    dropResource:'water'},
  {id:56, name:'Férosinge',   types:['fighting'],             habitat:'mountain',    captureRate:190, capture:190, rarity:'common',      biomeId:'mountain', dropResource:'viande'},
  {id:57, name:'Colossinge',  types:['fighting'],             habitat:'mountain',    captureRate:75,  capture:75,  rarity:'uncommon',    biomeId:'mountain', dropResource:'viande'},
  {id:58, name:'Caninos',     types:['fire'],                 habitat:'grassland',   captureRate:190, capture:190, rarity:'common',      biomeId:'volcano',  dropResource:'ember'},
  {id:59, name:'Arcanin',     types:['fire'],                 habitat:'grassland',   captureRate:75,  capture:75,  rarity:'uncommon',    biomeId:'mountain', dropResource:'ember'},
  {id:60, name:'Ptitard',     types:['water'],                habitat:'waters-edge', captureRate:255, capture:255, rarity:'common',      biomeId:'swamp',    dropResource:'water'},
  {id:61, name:'Têtarte',     types:['water'],                habitat:'waters-edge', captureRate:120, capture:120, rarity:'common',      biomeId:'swamp',    dropResource:'water'},
  {id:62, name:'Tartard',     types:['water','fighting'],     habitat:'waters-edge', captureRate:45,  capture:45,  rarity:'uncommon',    biomeId:'coast',    dropResource:'shell'},
  {id:63, name:'Abra',        types:['psychic'],              habitat:'urban',       captureRate:200, capture:200, rarity:'common',      biomeId:'ruins',    dropResource:'mushroom'},
  {id:64, name:'Kadabra',     types:['psychic'],              habitat:'urban',       captureRate:100, capture:100, rarity:'uncommon',    biomeId:'ruins',    dropResource:'mushroom'},
  {id:65, name:'Alakazam',    types:['psychic'],              habitat:'urban',       captureRate:50,  capture:50,  rarity:'uncommon',    biomeId:'ruins',    dropResource:'mushroom'},
  {id:66, name:'Machoc',      types:['fighting'],             habitat:'mountain',    captureRate:180, capture:180, rarity:'common',      biomeId:'mountain', dropResource:'stone'},
  {id:67, name:'Machopeur',   types:['fighting'],             habitat:'mountain',    captureRate:90,  capture:90,  rarity:'common',      biomeId:'mountain', dropResource:'stone'},
  {id:68, name:'Mackogneur',  types:['fighting'],             habitat:'mountain',    captureRate:45,  capture:45,  rarity:'rare',        biomeId:'cave',     dropResource:'stone'},
  {id:69, name:'Chétiflor',   types:['grass','poison'],       habitat:'grassland',   captureRate:255, capture:255, rarity:'common',      biomeId:'prairie',  dropResource:'leaf'},
  {id:70, name:'Boustiflor',  types:['grass','poison'],       habitat:'grassland',   captureRate:120, capture:120, rarity:'common',      biomeId:'prairie',  dropResource:'leaf'},
  {id:71, name:'Empiflor',    types:['grass','poison'],       habitat:'grassland',   captureRate:45,  capture:45,  rarity:'rare',        biomeId:'meadow',   dropResource:'nectar'},
  {id:72, name:'Tentacool',   types:['water','poison'],       habitat:'sea',         captureRate:190, capture:190, rarity:'common',      biomeId:'shore',    dropResource:'shell'},
  {id:73, name:'Tentacruel',  types:['water','poison'],       habitat:'sea',         captureRate:60,  capture:60,  rarity:'uncommon',    biomeId:'coast',    dropResource:'shell'},
  {id:74, name:'Racaillou',   types:['rock','ground'],        habitat:'mountain',    captureRate:255, capture:255, rarity:'common',      biomeId:'forest',   dropResource:'stone'},
  {id:75, name:'Gravalanch',  types:['rock','ground'],        habitat:'mountain',    captureRate:120, capture:120, rarity:'common',      biomeId:'cave',     dropResource:'stone'},
  {id:76, name:'Grolem',      types:['rock','ground'],        habitat:'mountain',    captureRate:45,  capture:45,  rarity:'rare',        biomeId:'cave',     dropResource:'stardust'},
  {id:77, name:'Ponyta',      types:['fire'],                 habitat:'grassland',   captureRate:190, capture:190, rarity:'common',      biomeId:'volcano',  dropResource:'ember'},
  {id:78, name:'Galopa',      types:['fire'],                 habitat:'grassland',   captureRate:60,  capture:60,  rarity:'uncommon',    biomeId:'volcano',  dropResource:'ember'},
  {id:79, name:'Ramoloss',    types:['water','psychic'],      habitat:'waters-edge', captureRate:190, capture:190, rarity:'common',      biomeId:'swamp',    dropResource:'water'},
  {id:80, name:'Flagadoss',   types:['water','psychic'],      habitat:'waters-edge', captureRate:75,  capture:75,  rarity:'uncommon',    biomeId:'coast',    dropResource:'shell'},
  {id:81, name:'Magnéti',     types:['electric','steel'],     habitat:'mountain',    captureRate:190, capture:190, rarity:'common',      biomeId:'mountain', dropResource:'spark'},
  {id:82, name:'Magnéton',    types:['electric','steel'],     habitat:'mountain',    captureRate:60,  capture:60,  rarity:'uncommon',    biomeId:'cave',     dropResource:'spark'},
  {id:83, name:'Canarticho',  types:['normal','flying'],      habitat:'grassland',   captureRate:45,  capture:45,  rarity:'rare',        biomeId:'meadow',   dropResource:'feather'},
  {id:84, name:'Doduo',       types:['normal','flying'],      habitat:'grassland',   captureRate:190, capture:190, rarity:'common',      biomeId:'prairie',  dropResource:'feather'},
  {id:85, name:'Dodrio',      types:['normal','flying'],      habitat:'grassland',   captureRate:45,  capture:45,  rarity:'rare',        biomeId:'meadow',   dropResource:'feather'},
  {id:86, name:'Otaria',      types:['water'],                habitat:'sea',         captureRate:190, capture:190, rarity:'common',      biomeId:'shore',    dropResource:'water'},
  {id:87, name:'Lamantine',   types:['water','ice'],          habitat:'sea',         captureRate:75,  capture:75,  rarity:'uncommon',    biomeId:'coast',    dropResource:'water'},
  {id:88, name:'Tadmorv',     types:['poison'],               habitat:'urban',       captureRate:190, capture:190, rarity:'common',      biomeId:'swamp',    dropResource:'ecto'},
  {id:89, name:'Grotadmorv',  types:['poison'],               habitat:'urban',       captureRate:75,  capture:75,  rarity:'uncommon',    biomeId:'swamp',    dropResource:'ecto'},
  {id:90, name:'Amonita',     types:['water','rock'],         habitat:'sea',         captureRate:190, capture:190, rarity:'common',      biomeId:'shore',    dropResource:'shell'},
  {id:91, name:'Amonistar',   types:['water','rock'],         habitat:'sea',         captureRate:60,  capture:60,  rarity:'uncommon',    biomeId:'coast',    dropResource:'stardust'},
  {id:92, name:'Fantominus',  types:['ghost','poison'],       habitat:'urban',       captureRate:190, capture:190, rarity:'common',      biomeId:'ruins',    dropResource:'ecto'},
  {id:93, name:'Spectrum',    types:['ghost','poison'],       habitat:'urban',       captureRate:90,  capture:90,  rarity:'common',      biomeId:'ruins',    dropResource:'ecto'},
  {id:94, name:'Ectoplasma',  types:['ghost','poison'],       habitat:'urban',       captureRate:45,  capture:45,  rarity:'rare',        biomeId:'ruins',    dropResource:'ecto'},
  {id:95, name:'Onix',        types:['rock','ground'],        habitat:'mountain',    captureRate:45,  capture:45,  rarity:'rare',        biomeId:'cave',     dropResource:'stardust'},
  {id:96, name:'Soporifik',   types:['psychic'],              habitat:'grassland',   captureRate:190, capture:190, rarity:'common',      biomeId:'ruins',    dropResource:'mushroom'},
  {id:97, name:'Hypno',       types:['psychic'],              habitat:'grassland',   captureRate:75,  capture:75,  rarity:'uncommon',    biomeId:'ruins',    dropResource:'mushroom'},
  {id:98, name:'Krabby',      types:['water'],                habitat:'sea',         captureRate:225, capture:225, rarity:'common',      biomeId:'shore',    dropResource:'shell'},
  {id:99, name:'Krabboss',    types:['water'],                habitat:'sea',         captureRate:60,  capture:60,  rarity:'uncommon',    biomeId:'coast',    dropResource:'shell'},
  {id:100,name:'Voltorbe',    types:['electric'],             habitat:'grassland',   captureRate:190, capture:190, rarity:'common',      biomeId:'prairie',  dropResource:'spark'},
  {id:101,name:'Électrode',   types:['electric'],             habitat:'grassland',   captureRate:60,  capture:60,  rarity:'uncommon',    biomeId:'meadow',   dropResource:'spark'},
  {id:102,name:'Noeunoeuf',   types:['grass','psychic'],      habitat:'grassland',   captureRate:90,  capture:90,  rarity:'uncommon',    biomeId:'forest',   dropResource:'leaf'},
  {id:103,name:'Noadkoko',    types:['grass','psychic'],      habitat:'grassland',   captureRate:45,  capture:45,  rarity:'rare',        biomeId:'meadow',   dropResource:'nectar'},
  {id:104,name:'Osselait',    types:['ground'],               habitat:'grassland',   captureRate:190, capture:190, rarity:'common',      biomeId:'cave',     dropResource:'stone'},
  {id:105,name:'Ossatueur',   types:['ground'],               habitat:'grassland',   captureRate:75,  capture:75,  rarity:'uncommon',    biomeId:'cave',     dropResource:'stone'},
  {id:106,name:'Kicklee',     types:['fighting'],             habitat:'urban',       captureRate:45,  capture:45,  rarity:'rare',        biomeId:'mountain', dropResource:'viande'},
  {id:107,name:'Tygnon',      types:['fighting'],             habitat:'urban',       captureRate:45,  capture:45,  rarity:'rare',        biomeId:'mountain', dropResource:'viande'},
  {id:108,name:'Excelangue',  types:['normal'],               habitat:'grassland',   captureRate:45,  capture:45,  rarity:'rare',        biomeId:'meadow',   dropResource:'viande'},
  {id:109,name:'Smogo',       types:['poison'],               habitat:'urban',       captureRate:190, capture:190, rarity:'very_common', biomeId:'swamp',    dropResource:'ecto'},
  {id:110,name:'Smogogo',     types:['poison'],               habitat:'urban',       captureRate:60,  capture:60,  rarity:'uncommon',    biomeId:'swamp',    dropResource:'ecto'},
  {id:111,name:'Rhinocorne',  types:['ground','rock'],        habitat:'grassland',   captureRate:120, capture:120, rarity:'common',      biomeId:'cave',     dropResource:'stone'},
  {id:112,name:'Rhinoféros',  types:['ground','rock'],        habitat:'grassland',   captureRate:60,  capture:60,  rarity:'uncommon',    biomeId:'mountain', dropResource:'stardust'},
  {id:113,name:'Leveinard',   types:['normal'],               habitat:'grassland',   captureRate:30,  capture:30,  rarity:'rare',        biomeId:'shore',    dropResource:'milk'},
  {id:114,name:'Saquedeneu',  types:['grass'],                habitat:'forest',      captureRate:45,  capture:45,  rarity:'uncommon',    biomeId:'forest',   dropResource:'leaf'},
  {id:115,name:'Kangourex',   types:['normal'],               habitat:'grassland',   captureRate:45,  capture:45,  rarity:'rare',        biomeId:'shore',    dropResource:'viande'},
  {id:116,name:'Hypotrempe',  types:['water'],                habitat:'sea',         captureRate:225, capture:225, rarity:'common',      biomeId:'swamp',    dropResource:'water'},
  {id:117,name:'Hypocéan',    types:['water'],                habitat:'sea',         captureRate:75,  capture:75,  rarity:'uncommon',    biomeId:'coast',    dropResource:'water'},
  {id:118,name:'Poissirène',  types:['water'],                habitat:'waters-edge', captureRate:225, capture:225, rarity:'common',      biomeId:'shore',    dropResource:'water'},
  {id:119,name:'Poissoroy',   types:['water'],                habitat:'waters-edge', captureRate:60,  capture:60,  rarity:'uncommon',    biomeId:'coast',    dropResource:'water'},
  {id:120,name:'Stari',       types:['water'],                habitat:'sea',         captureRate:225, capture:225, rarity:'common',      biomeId:'shore',    dropResource:'shell'},
  {id:121,name:'Staross',     types:['water','psychic'],      habitat:'sea',         captureRate:60,  capture:60,  rarity:'uncommon',    biomeId:'coast',    dropResource:'stardust'},
  {id:122,name:'M. Mime',     types:['psychic','fairy'],      habitat:'urban',       captureRate:45,  capture:45,  rarity:'rare',        biomeId:'ruins',    dropResource:'mushroom'},
  {id:123,name:'Insécateur',  types:['bug','flying'],         habitat:'forest',      captureRate:45,  capture:45,  rarity:'rare',        biomeId:'forest',   dropResource:'silk'},
  {id:124,name:'Lippoutou',   types:['ice','psychic'],        habitat:'urban',       captureRate:45,  capture:45,  rarity:'rare',        biomeId:'mountain', dropResource:'mushroom'},
  {id:125,name:'Élektek',     types:['electric'],             habitat:'grassland',   captureRate:45,  capture:45,  rarity:'rare',        biomeId:'mountain', dropResource:'spark'},
  {id:126,name:'Magmar',      types:['fire'],                 habitat:'mountain',    captureRate:45,  capture:45,  rarity:'rare',        biomeId:'volcano',  dropResource:'ember'},
  {id:127,name:'Scarabrute',  types:['bug'],                  habitat:'forest',      captureRate:45,  capture:45,  rarity:'rare',        biomeId:'forest',   dropResource:'silk'},
  {id:128,name:'Tauros',      types:['normal'],               habitat:'grassland',   captureRate:45,  capture:45,  rarity:'rare',        biomeId:'prairie',  dropResource:'viande'},
  {id:129,name:'Magicarpe',   types:['water'],                habitat:'sea',         captureRate:255, capture:255, rarity:'very_common', biomeId:'shore',    dropResource:'water'},
  {id:130,name:'Léviator',    types:['water','flying'],       habitat:'sea',         captureRate:45,  capture:45,  rarity:'very_rare',   biomeId:'coast',    dropResource:'shell'},
  {id:131,name:'Lokhlass',    types:['water','ice'],          habitat:'sea',         captureRate:45,  capture:45,  rarity:'rare',        biomeId:'mountain', dropResource:'water'},
  {id:132,name:'Métamorph',   types:['normal'],               habitat:'grassland',   captureRate:35,  capture:35,  rarity:'very_rare',   biomeId:'ruins',    dropResource:'mushroom'},
  {id:133,name:'Évoli',       types:['normal'],               habitat:'urban',       captureRate:45,  capture:45,  rarity:'uncommon',    biomeId:'meadow',   dropResource:'viande'},
  {id:134,name:'Aquali',      types:['water'],                habitat:'urban',       captureRate:45,  capture:45,  rarity:'rare',        biomeId:'shore',    dropResource:'water'},
  {id:135,name:'Voltali',     types:['electric'],             habitat:'urban',       captureRate:45,  capture:45,  rarity:'rare',        biomeId:'meadow',   dropResource:'spark'},
  {id:136,name:'Pyroli',      types:['fire'],                 habitat:'urban',       captureRate:45,  capture:45,  rarity:'rare',        biomeId:'volcano',  dropResource:'ember'},
  {id:137,name:'Porygon',     types:['normal'],               habitat:'urban',       captureRate:45,  capture:45,  rarity:'very_rare',   biomeId:'ruins',    dropResource:'spark'},
  {id:138,name:'Amonita-f',   types:['rock','water'],         habitat:'sea',         captureRate:45,  capture:45,  rarity:'rare',        biomeId:'coast',    dropResource:'shell'},
  {id:139,name:'Amonistar-f', types:['rock','water'],         habitat:'sea',         captureRate:45,  capture:45,  rarity:'rare',        biomeId:'coast',    dropResource:'stardust'},
  {id:140,name:'Kabuto',      types:['rock','water'],         habitat:'sea',         captureRate:45,  capture:45,  rarity:'rare',        biomeId:'cave',     dropResource:'stone'},
  {id:141,name:'Kabutops',    types:['rock','water'],         habitat:'sea',         captureRate:45,  capture:45,  rarity:'rare',        biomeId:'cave',     dropResource:'stardust'},
  {id:142,name:'Aérodactyl',  types:['rock','flying'],        habitat:'mountain',    captureRate:45,  capture:45,  rarity:'very_rare',   biomeId:'mountain', dropResource:'stardust'},
  {id:143,name:'Ronflex',     types:['normal'],               habitat:'grassland',   captureRate:25,  capture:25,  rarity:'very_rare',   biomeId:'forest',   dropResource:'milk'},
  {id:144,name:'Artikodin',   types:['ice','flying'],         habitat:'rare',        captureRate:3,   capture:3,   rarity:'legendary',   biomeId:'mountain', dropResource:'stone',    spawnWeight:1.0},
  {id:145,name:'Électhor',    types:['electric','flying'],    habitat:'rare',        captureRate:3,   capture:3,   rarity:'legendary',   biomeId:'mountain', dropResource:'spark',    spawnWeight:1.0},
  {id:146,name:'Sulfura',     types:['fire','flying'],        habitat:'rare',        captureRate:3,   capture:3,   rarity:'legendary',   biomeId:'volcano',  dropResource:'ember',    spawnWeight:0.2},
  {id:147,name:'Minidraco',   types:['dragon'],               habitat:'waters-edge', captureRate:45,  capture:45,  rarity:'very_rare',   biomeId:'coast',    dropResource:'stardust'},
  {id:148,name:'Draco',       types:['dragon'],               habitat:'waters-edge', captureRate:45,  capture:45,  rarity:'very_rare',   biomeId:'coast',    dropResource:'stardust'},
  {id:149,name:'Dracolosse',  types:['dragon','flying'],      habitat:'waters-edge', captureRate:45,  capture:45,  rarity:'very_rare',   biomeId:'mountain', dropResource:'stardust'},
  {id:150,name:'Mewtwo',      types:['psychic'],              habitat:'rare',        captureRate:3,   capture:3,   rarity:'legendary',   biomeId:'ruins',    dropResource:'mushroom', spawnWeight:0.5},
  {id:151,name:'Mew',         types:['psychic'],              habitat:'rare',        captureRate:45,  capture:45,  rarity:'legendary',   biomeId:'ruins',    dropResource:'nectar',   spawnWeight:0.5},
];

// ── BIOMES (10) ──────────────────────────────────────────────────────
export const BIOMES: Biome[] = [
  { id:'forest',   label:'Forêt Émeraude',    weathers:['sunny','rainy','misty'],    types:['grass','bug','normal','flying','poison'],      optimalHour:[6,16],  spawnRate:'high',      unlockLevel:0,
    dex:[1,2,10,11,15,20,46,74,102,114,123,127,143] },
  { id:'prairie',  label:'Prairie Dorée',     weathers:['sunny','windy','cloudy'],   types:['normal','electric','flying','fairy','poison'],  optimalHour:[0,23],  spawnRate:'very_high', unlockLevel:0,
    dex:[12,16,17,19,21,23,25,27,29,30,32,33,35,39,43,44,48,52,69,70,84,100,128] },
  { id:'meadow',   label:'Clairière Sauvage', weathers:['sunny','cloudy','windy'],   types:['normal','flying','grass','poison','fairy'],     optimalHour:[9,18],  spawnRate:'medium',    unlockLevel:999,
    dex:[3,18,26,31,34,36,40,45,53,71,83,85,101,103,108,133,135] },
  { id:'swamp',    label:'Marécage Brumeux',  weathers:['rainy','misty','stormy'],   types:['water','poison','ground','bug'],               optimalHour:[18,23], spawnRate:'medium',    unlockLevel:1,
    dex:[13,14,24,54,60,61,79,88,89,109,110,116] },
  { id:'cave',     label:'Caverne de Mica',   weathers:[],                           types:['rock','ground','poison','flying','ghost'],      optimalHour:[20,6],  spawnRate:'medium',    unlockLevel:999,
    dex:[28,41,47,49,50,51,68,75,76,82,95,104,105,111,140,141] },
  { id:'shore',    label:'Plage de Sable',    weathers:['sunny','windy','stormy'],   types:['water','rock','normal'],                       optimalHour:[8,18],  spawnRate:'high',      unlockLevel:4,
    dex:[7,72,86,90,98,113,115,118,120,129,134] },
  { id:'coast',    label:'Côte Rocheuse',     weathers:['sunny','windy','stormy'],   types:['water','rock','flying','dragon'],               optimalHour:[12,17], spawnRate:'low',       unlockLevel:8,
    dex:[8,9,55,62,73,80,87,91,99,117,119,121,130,138,139,147,148] },
  { id:'mountain', label:'Montagne Neigeuse', weathers:['snowy','misty','windy'],    types:['ice','rock','fighting','dragon'],               optimalHour:[6,10],  spawnRate:'low',       unlockLevel:9,
    dex:[6,22,56,57,59,66,67,81,106,107,112,124,125,131,142,144,145,149] },
  { id:'volcano',  label:'Volcan Ardent',     weathers:['ashes','extreme_heat'],     types:['fire','rock','ground'],                        optimalHour:[12,16], spawnRate:'low',       unlockLevel:9,
    dex:[4,5,37,38,58,77,78,126,136,146] },
  { id:'ruins',    label:'Ruines Oubliées',   weathers:['misty'],                    types:['ghost','psychic','dark'],                      optimalHour:[20,6],  spawnRate:'very_low',  unlockLevel:11,
    dex:[42,63,64,65,92,93,94,96,97,122,132,137,150,151] },
];

// ── PROFILS DE SPAWN ────────────────────────────────────────────────
// Chaque biome a un profil qui détermine la distribution des raretés.
// La confiance (biomeTrust 0–100) ajuste dynamiquement ces probabilités :
// plus la confiance est haute, plus les raretés élevées apparaissent.
export type SpawnProfile = 'discovery' | 'exploration' | 'depth' | 'sanctuary';

const RARITY_ORDER: Rarity[] = ['very_common', 'common', 'uncommon', 'rare', 'very_rare', 'legendary'];

export const SPAWN_PROFILES: Record<SpawnProfile, Record<Rarity, number>> = {
  discovery:   { very_common: 0.45, common: 0.30, uncommon: 0.18, rare: 0.06, very_rare: 0.01, legendary: 0.00 },
  exploration: { very_common: 0.25, common: 0.35, uncommon: 0.25, rare: 0.12, very_rare: 0.03, legendary: 0.00 },
  depth:       { very_common: 0.10, common: 0.25, uncommon: 0.35, rare: 0.20, very_rare: 0.08, legendary: 0.02 },
  sanctuary:   { very_common: 0.05, common: 0.20, uncommon: 0.30, rare: 0.25, very_rare: 0.15, legendary: 0.05 },
};

export const BIOME_SPAWN_PROFILE: Record<string, SpawnProfile> = {
  forest:   'discovery',
  prairie:  'discovery',
  swamp:    'exploration',
  shore:    'exploration',
  meadow:   'exploration',
  cave:     'depth',
  coast:    'depth',
  mountain: 'depth',
  volcano:  'depth',
  ruins:    'sanctuary',
};

export const TRUST_PROFILE_MULTIPLIER: Record<SpawnProfile, number> = {
  discovery:   0.3,
  exploration: 0.7,
  depth:       1.0,
  sanctuary:   1.3,
};

// Calcule les probabilités de spawn pour un biome à un niveau de confiance donné.
// trust=50 → probabilités de base. trust=100 → favorise les raretés élevées.
// trust=0  → favorise les raretés communes.
export function getSpawnProbabilities(biomeId: string, trust: number): Record<Rarity, number> {
  const profile  = BIOME_SPAWN_PROFILE[biomeId] ?? 'discovery';
  const baseProbs = SPAWN_PROFILES[profile];
  const trustMult = TRUST_PROFILE_MULTIPLIER[profile];
  const trustMod  = ((trust - 50) / 500) * trustMult;
  const adjusted: Record<Rarity, number> = {
    very_common: baseProbs.very_common - trustMod * 0.5,
    common:      baseProbs.common      - trustMod * 0.3,
    uncommon:    baseProbs.uncommon    + trustMod * 0.1,
    rare:        baseProbs.rare        + trustMod * 0.4,
    very_rare:   baseProbs.very_rare   + trustMod * 0.2,
    legendary:   baseProbs.legendary   + trustMod * 0.1,
  };
  const clamped = Object.fromEntries(
    Object.entries(adjusted).map(([k, v]) => [k, Math.max(0, v)])
  ) as Record<Rarity, number>;
  const sum = Object.values(clamped).reduce((a, b) => a + b, 0);
  if (sum === 0) return baseProbs;
  return Object.fromEntries(
    Object.entries(clamped).map(([k, v]) => [k, v / sum])
  ) as Record<Rarity, number>;
}

export function pickRarity(probs: Record<Rarity, number>): Rarity {
  const roll = Math.random();
  let cumul = 0;
  for (const r of RARITY_ORDER) {
    cumul += probs[r];
    if (roll <= cumul) return r;
  }
  return 'very_common';
}

function pickPokemonInRarity(candidates: PokemonEntry[]): PokemonEntry | null {
  const totalWeight = candidates.reduce((sum, p) => sum + (p.spawnWeight ?? 1.0), 0);
  if (totalWeight < 1.0 && Math.random() > totalWeight) return null;
  let roll = Math.random() * totalWeight;
  for (const p of candidates) {
    roll -= p.spawnWeight ?? 1.0;
    if (roll <= 0) return p;
  }
  return candidates[candidates.length - 1];
}

export function pickSpawnFromBiome(biomeId: string, trust: number, pokedex: PokemonEntry[]): PokemonEntry {
  const biomePokemon = pokedex.filter(p => p.biomeId === biomeId);
  const probs = getSpawnProbabilities(biomeId, trust);
  for (let attempt = 0; attempt < 10; attempt++) {
    const rarity = pickRarity(probs);
    const candidates = biomePokemon.filter(p => p.rarity === rarity);
    if (candidates.length === 0) continue;
    const picked = pickPokemonInRarity(candidates);
    if (picked !== null) return picked;
  }
  const fallback = biomePokemon.find(p => p.rarity === 'common' || p.rarity === 'very_common');
  return fallback ?? biomePokemon[0];
}

// ── RESSOURCES (21 de base + 8 appâts craftés) ───────────────────────
export const INITIAL_RESOURCES: Resource[] = [
  { id:'oran',      label:'Baie Oran',         icon:'🫐', qty:20, category:'nourriture', description:'Baie bleue commune. Base de la plupart des appâts.' },
  { id:'sitrus',    label:'Baie Sitrus',        icon:'🍊', qty:0,  category:'nourriture', description:'Grosse baie orange. Restaure plus de faim.' },
  { id:'pamtre',    label:'Baie Pamtre',        icon:'🫒', qty:0,  category:'nourriture', description:'Baie juteuse. Restaure faim et soif simultanément.' },
  { id:'kika',      label:'Baie Kika',          icon:'🌶️', qty:0,  category:'nourriture', description:'Épicée. Réservée aux Pokémon Feu.' },
  { id:'peche',     label:'Baie Pêche',         icon:'🍑', qty:0,  category:'nourriture', description:'Douce et sucrée. Augmente légèrement le bonheur.' },
  { id:'viande',    label:'Viande séchée',      icon:'🥩', qty:0,  category:'nourriture', description:'Produite par les Pokémon Combat et Normal.' },
  { id:'nectar',    label:'Nectar floral',      icon:'🌸', qty:0,  category:'nourriture', description:'De Paras et Rafflesia. Restaure le bonheur.' },
  { id:'water',     label:'Eau fraîche',        icon:'💧', qty:20, category:'boisson',    description:'Restaure la soif de tous.' },
  { id:'seawater',  label:'Eau de mer',         icon:'🌊', qty:0,  category:'boisson',    description:'Récoltée sur la Côte. Distillable (tech CR-4).' },
  { id:'milk',      label:'Lait de Rondoudou',  icon:'🥛', qty:0,  category:'boisson',    description:'Restaure massivement tout.' },
  { id:'stone',     label:'Éclat de pierre',    icon:'🪨', qty:5,  category:'mineral',    description:'Fragment minéral des cavernes.' },
  { id:'stardust',  label:"Poudre d'étoile",    icon:'✨', qty:0,  category:'mineral',    description:'Des Pokémon Roche évolués.' },
  { id:'shell',     label:'Écaille nacrée',     icon:'🐚', qty:0,  category:'mineral',    description:'Des Pokémon Eau côtiers.' },
  { id:'leaf',      label:'Feuille sèche',      icon:'🍂', qty:3,  category:'materiau',   description:'Matériau polyvalent de base.' },
  { id:'silk',      label:'Toile de soie',      icon:'🕸️', qty:0,  category:'materiau',   description:'De Caterpie et Aspicot.' },
  { id:'nut',       label:'Coque de noix',      icon:'🌰', qty:2,  category:'materiau',   description:'Drop secondaire des Pokémon qui produisent des feuilles (Plante) ou des champignons (Paras, Parasect).' },
  { id:'ecto',      label:'Ectoplasme',         icon:'👻', qty:0,  category:'materiau',   description:'De Fantominus et Spectrum.' },
  { id:'ember',     label:'Braise ardente',     icon:'🔥', qty:0,  category:'energie',    description:'Des Pokémon Feu.' },
  { id:'spark',     label:'Charge électrique',  icon:'⚡', qty:0,  category:'energie',    description:'Des Pokémon Électrik.' },
  { id:'feather',   label:'Plume légère',       icon:'🪶', qty:0,  category:'materiau',   description:'Des Pokémon Vol.' },
  { id:'mushroom',  label:'Champignon mystère', icon:'🍄', qty:0,  category:'materiau',   description:'De Paras/Parasect.' },
  // Objets d'élevage craftés (démarrent à 0)
  { id:'feeder',  label:'Mangeoire',          icon:'🍽️', qty:0, category:'elevage', description:'Réduit la décroissance de faim de 25% pendant 24h.' },
  { id:'waterer', label:'Abreuvoir basique',  icon:'🚰', qty:0, category:'elevage', description:'Réduit la décroissance de soif de 30% pendant 24h.' },
  { id:'wat2',    label:'Abreuvoir amélioré', icon:'🪣', qty:0, category:'elevage', description:'Réduit la décroissance de soif de 60% pendant 24h.' },
  { id:'cushion', label:'Coussin de bonheur', icon:'🛋️', qty:0, category:'elevage', description:'Réduit la perte de bonheur de 50% pendant 24h.' },
  // Appâts craftés (démarrent à 0)
  { id:'bait_oran',   label:'Appât Baie Oran',   icon:'🫐', qty:0, category:'bait', description:'Attire Plante, Eau, Normal +20%.' },
  { id:'bait_sitrus', label:'Appât Baie Sitrus',  icon:'🍊', qty:0, category:'bait', description:'Attire Feu, Sol, Roche +25%.' },
  { id:'bait_kika',   label:'Appât Baie Kika',    icon:'🌶️', qty:0, category:'bait', description:'Attire Feu, Combat +40%.' },
  { id:'bait_floral', label:'Appât Floral',        icon:'🌸', qty:0, category:'bait', description:'Attire Insecte, Fée, Plante.' },
  { id:'bait_water',  label:'Appât Aquatique',     icon:'🌊', qty:0, category:'bait', description:'Attire Eau, Roche +30%.' },
  { id:'bait_cave',   label:'Appât Souterrain',    icon:'🪨', qty:0, category:'bait', description:'Attire Roche, Sol, Poison.' },
  { id:'bait_night',  label:'Appât Nocturne',      icon:'👻', qty:0, category:'bait', description:'Attire Spectre, Psy (nuit ×2).' },
  { id:'sweet',       label:'Appât Doux',          icon:'🍬', qty:0, category:'bait', description:'Attire Normal, Fée, Vol +30%.' },
];

// ── BALLS ────────────────────────────────────────────────────────────
export const INITIAL_BALLS: Ball[] = [
  { id:'pokeball',   name:'Poké Ball',   count:20, mult:1.0, color:'#c45a4a' },
  { id:'superball',  name:'Super Ball',  count:10, mult:1.5, color:'#5a7fb0' },
  { id:'hyperball',  name:'Hyper Ball',  count:5,  mult:2.0, color:'#d49a3a' },
  { id:'nightball',  name:'Nuit Ball',   count:0,  mult:3.0, color:'#3a3470', note:'nuit ×3.0 / jour ×1.0' },
  { id:'chronoball', name:'Chrono Ball', count:0,  mult:1.0, color:'#6a9b5a', note:'+0.1× / minute (max ×4)' },
  { id:'floreball',  name:'Flore Ball',  count:0,  mult:2.5, color:'#7a9b5a', note:'Forêt/Prairie ×2.5' },
];

export const INITIAL_ELEVAGE: ElevageEntry[] = [];
export const STARTER_POOL = [1, 4, 7, 25, 133];

// ── RECETTES (23) ────────────────────────────────────────────────────
export const RECIPES: Recipe[] = [
  { id:'bait_oran',   label:'Appât Baie Oran',   category:'bait',    unlockedBy:null,   ingredients:[{id:'oran',qty:3},{id:'leaf',qty:2}],                              output:{id:'bait_oran',qty:1},   effect:'Attire Plante, Eau, Normal +20% pendant 2h' },
  { id:'bait_sitrus', label:'Appât Baie Sitrus',  category:'bait',    unlockedBy:null,   ingredients:[{id:'sitrus',qty:3},{id:'nut',qty:1}],                             output:{id:'bait_sitrus',qty:1}, effect:'Attire Feu, Sol, Roche +25%' },
  { id:'bait_kika',   label:'Appât Baie Kika',    category:'bait',    unlockedBy:null,   ingredients:[{id:'kika',qty:4},{id:'ember',qty:2}],                             output:{id:'bait_kika',qty:1},   effect:'Attire Feu, Combat +40% (x2 la nuit)' },
  { id:'bait_floral', label:'Appât Floral',        category:'bait',    unlockedBy:null,   ingredients:[{id:'nectar',qty:3},{id:'oran',qty:2}],                            output:{id:'bait_floral',qty:1}, effect:'Attire Insecte, Fée, Plante' },
  { id:'bait_water',  label:'Appât Aquatique',     category:'bait',    unlockedBy:null,   ingredients:[{id:'water',qty:4},{id:'shell',qty:2}],                            output:{id:'bait_water',qty:1},  effect:'Attire Eau, Roche +30%' },
  { id:'bait_cave',   label:'Appât Souterrain',    category:'bait',    unlockedBy:null,   ingredients:[{id:'stone',qty:3},{id:'nut',qty:2}],                              output:{id:'bait_cave',qty:1},   effect:'Attire Roche, Sol, Poison (Caverne/Montagne)' },
  { id:'bait_night',  label:'Appât Nocturne',      category:'bait',    unlockedBy:'CR-1', ingredients:[{id:'ecto',qty:2},{id:'nectar',qty:2},{id:'leaf',qty:3}],           output:{id:'bait_night',qty:1},  effect:'Attire Spectre, Psy — apparitions ×2 entre 20h–6h' },
  { id:'sweet',       label:'Appât Doux',          category:'bait',    unlockedBy:'CR-1', ingredients:[{id:'peche',qty:2},{id:'milk',qty:1}],                             output:{id:'sweet',qty:1},       effect:'Attire Normal, Fée, Vol +30%' },
  { id:'pokeball',    label:'Poké Ball',           category:'ball',    unlockedBy:null,   ingredients:[{id:'leaf',qty:5},{id:'stone',qty:2}],                             output:{id:'pokeball',qty:3},    effect:'×1.0 taux de base — produit ×3' },
  { id:'superball',   label:'Super Ball',          category:'ball',    unlockedBy:null,   ingredients:[{id:'leaf',qty:5},{id:'stardust',qty:1},{id:'water',qty:3}],        output:{id:'superball',qty:2},   effect:'×1.5 tous Pokémon' },
  { id:'hyperball',   label:'Hyper Ball',          category:'ball',    unlockedBy:'CA-1', ingredients:[{id:'stardust',qty:4},{id:'spark',qty:2},{id:'stone',qty:3}],       output:{id:'hyperball',qty:1},   effect:'×2.0 tous Pokémon' },
  { id:'nightball',   label:'Nuit Ball',           category:'ball',    unlockedBy:'CA-1', ingredients:[{id:'ecto',qty:3},{id:'nut',qty:2},{id:'stardust',qty:1}],          output:{id:'nightball',qty:1},   effect:'×3.0 entre 20h–6h / ×1.0 le jour' },
  { id:'chronoball',  label:'Chrono Ball',         category:'ball',    unlockedBy:'CA-2', ingredients:[{id:'silk',qty:4},{id:'spark',qty:3},{id:'stardust',qty:2}],        output:{id:'chronoball',qty:1},  effect:'×1.0 → ×4.0 (+0.1× par minute)' },
  { id:'floreball',   label:'Flore Ball',          category:'ball',    unlockedBy:'CR-1', ingredients:[{id:'nectar',qty:3},{id:'leaf',qty:4}],                             output:{id:'floreball',qty:1},   effect:'×2.5 en biome Forêt/Prairie' },
  { id:'waterer',     label:'Abreuvoir basique',   category:'elevage', unlockedBy:null,   ingredients:[{id:'stone',qty:3},{id:'water',qty:2}],                             output:{id:'waterer',qty:1},     effect:'Soif décline -30%' },
  { id:'wat2',        label:'Abreuvoir amélioré',  category:'elevage', unlockedBy:null,   ingredients:[{id:'silk',qty:2},{id:'stone',qty:4},{id:'water',qty:5}],           output:{id:'wat2',qty:1},        effect:'Soif décline -60%' },
  { id:'feeder',      label:'Mangeoire standard',  category:'elevage', unlockedBy:null,   ingredients:[{id:'nut',qty:3},{id:'leaf',qty:3}],                                output:{id:'feeder',qty:1},      effect:'Faim décline -25%' },
  { id:'cushion',     label:'Coussin de bonheur',  category:'elevage', unlockedBy:null,   ingredients:[{id:'nectar',qty:3},{id:'milk',qty:1},{id:'peche',qty:2}],          output:{id:'cushion',qty:1},     effect:'Bonheur décline -50%' },
  { id:'nest',        label:'Nid douillet',        category:'elevage', unlockedBy:'CR-3', ingredients:[{id:'feather',qty:4},{id:'silk',qty:3}],                             output:{id:'nest',qty:1},        effect:'Cooldown reproduction -20%' },
  { id:'ghostlamp',   label:'Lampe à spectre',     category:'elevage', unlockedBy:'CR-5', ingredients:[{id:'ecto',qty:2},{id:'spark',qty:1},{id:'stardust',qty:2}],         output:{id:'ghostlamp',qty:1},   effect:'Drops de nuit ×2' },
  { id:'distillation',label:'Distillation',        category:'utility', unlockedBy:'CR-4', ingredients:[{id:'seawater',qty:1}],                                               output:{id:'water',qty:5},       effect:'1 Eau de mer → 5 Eau fraîche' },
];

// ── EXTENSIONS D'ENCLOS (5 paliers) ─────────────────────────────────
export const PEN_BASE_CAPACITY  = 12;
export const PEN_MAX_EXTENSIONS = 5;
export const PEN_MAX_CAPACITY   = 42;
export const PEN_EXTENSIONS: Array<{
  level: number; capacity: number;
  cost: { stone: number; nut: number; silk: number };
  minTrainerLevel: number;
}> = [
  { level: 1, capacity: 18, cost: { stone: 20,  nut: 5,   silk: 10  }, minTrainerLevel: 2  },
  { level: 2, capacity: 24, cost: { stone: 50,  nut: 15,  silk: 25  }, minTrainerLevel: 4  },
  { level: 3, capacity: 30, cost: { stone: 100, nut: 30,  silk: 50  }, minTrainerLevel: 6  },
  { level: 4, capacity: 36, cost: { stone: 200, nut: 60,  silk: 100 }, minTrainerLevel: 8  },
  { level: 5, capacity: 42, cost: { stone: 400, nut: 120, silk: 200 }, minTrainerLevel: 10 },
];

// ── TECH NODES (23) ─────────────────────────────────────────────────
export const TECH_NODES: TechNode[] = [
  // === EXPLORATION ===
  { id:'EX-1', branch:'exploration', tier:1, cost:1, label:'Clairière Sauvage',  requires:[],              description:'Débloque le biome Clairière Sauvage.',                              x:14, y:42, unlocksbiome:'meadow' },
  { id:'EX-2', branch:'exploration', tier:1, cost:1, label:'Vision Aiguisée',    requires:[],              description:'Les noms des Pokémon spawnés sont visibles sans survol.',            x:32, y:42 },
  { id:'EX-3', branch:'exploration', tier:2, cost:1, label:'Pisteur Aguerri',    requires:['EX-1'],        description:'+1 Pokémon spawné par biome (3–5 → 4–6).',                          x:22, y:26 },
  { id:'EX-4', branch:'exploration', tier:2, cost:1, label:'Caverne de Mica',    requires:['EX-2','EX-3'], description:'Débloque le biome Caverne de Mica.',                                 x:18, y:9,  unlocksbiome:'cave' },
  { id:'EX-5', branch:'exploration', tier:3, cost:2, label:'Confiance Lente',    requires:['EX-3'],        description:'Réduit de 50% la décroissance de confiance de biome.',              x:36, y:14 },
  { id:'EX-6', branch:'exploration', tier:3, cost:2, label:'Sentier Express',    requires:['EX-4'],        description:'Les biomes mémorisent leur appât actif au changement de page.',     x:8,  y:22 },
  // === ÉLEVAGE ===
  { id:'EL-1', branch:'elevage',     tier:1, cost:1, label:'Confort Basique',    requires:[],              description:'Réduit de 30% la décroissance de faim et soif.',                   x:80, y:42 },
  { id:'EL-2', branch:'elevage',     tier:2, cost:1, label:'Couvée',             requires:['EL-1'],        description:'Débloque la reproduction entre Pokémon compatibles.',               x:72, y:24 },
  { id:'EL-3', branch:'elevage',     tier:3, cost:2, label:'Incubation Optimisée',requires:['EL-2'],       description:'Temps d\'éclosion des œufs : 2h → 1h (−50%).',                     x:56, y:10 },
  { id:'EL-4', branch:'elevage',     tier:3, cost:2, label:'Génétique Rare',     requires:['EL-2'],        description:'5% de chance qu\'un œuf produise une forme rare (drops ×1.5).',    x:76, y:8  },
  { id:'EL-5', branch:'elevage',     tier:3, cost:2, label:'Récolte Heureuse',   requires:['EL-1','EX-1'], description:'+1 ressource bonus par drop si bonheur ≥ 80%.',                     x:92, y:18 },
  { id:'EL-7', branch:'elevage',     tier:2, cost:1, label:'Enclos Spacieux',    requires:['EL-1'],        description:'Réduit de 30% le coût en ressources des extensions d\'enclos.',    x:94, y:32 },
  // === CAPTURE ===
  { id:'CA-1', branch:'capture',     tier:1, cost:1, label:'Précision Globale',  requires:[],              description:'+10% taux de capture global, débloque Hyper Ball et Nuit Ball.',   x:18, y:58 },
  { id:'CA-2', branch:'capture',     tier:2, cost:1, label:'Maître Horloger',    requires:['CA-1'],        description:'Débloque la recette Chrono Ball.',                                  x:8,  y:76 },
  { id:'CA-3', branch:'capture',     tier:2, cost:1, label:'Œil Nocturne',       requires:['CA-1'],        description:'+20% taux de capture entre 20h et 6h.',                            x:26, y:84 },
  { id:'CA-4', branch:'capture',     tier:3, cost:2, label:'Patience Stratégique',requires:['CA-2'],       description:'Les Pokémon ne s\'enfuient qu\'après 7 échecs au lieu de 5.',      x:12, y:90 },
  { id:'CA-5', branch:'capture',     tier:3, cost:2, label:'Chasseur Légendaire', requires:['CA-1','CA-3','EX-4'], description:'Les Pokémon légendaires sont visibles avec un pulse doré.', x:36, y:70 },
  // === CRAFT ===
  { id:'CR-1', branch:'craft',       tier:1, cost:1, label:'Apprenti Artisan',   requires:[],              description:'Débloque Appât Nocturne, Appât Doux et Flore Ball.',                x:84, y:58 },
  { id:'CR-2', branch:'craft',       tier:1, cost:1, label:'Optimisation Matérielle', requires:[],         description:'−1 ingrédient mineur par craft (le plus rare est préservé).',      x:66, y:52 },
  { id:'CR-3', branch:'craft',       tier:2, cost:1, label:'Maître Nicheur',     requires:['CR-1'],        description:'Débloque la recette Nid douillet.',                                 x:90, y:76 },
  { id:'CR-4', branch:'craft',       tier:2, cost:1, label:'Distillation',       requires:['CR-2'],        description:'Transforme 1× Eau de mer en 5× Eau fraîche (recette dédiée).',     x:68, y:76 },
  { id:'CR-5', branch:'craft',       tier:3, cost:2, label:'Alchimie Spectrale', requires:['CR-3','CR-1'], description:'Débloque la recette Lampe à spectre.',                              x:86, y:90 },
  { id:'CR-6', branch:'craft',       tier:3, cost:2, label:'Production en Série',requires:['CR-2','CR-4','EL-5'], description:'Tous les crafts produisent +1 unité.',                     x:64, y:90 },
];

export const TECH_EDGES: [TechId, TechId][] = [
  ['EX-1','EX-3'],
  ['EX-2','EX-4'],['EX-3','EX-4'],
  ['EX-3','EX-5'],['EX-4','EX-6'],
  ['EL-1','EL-2'],
  ['EL-2','EL-3'],['EL-2','EL-4'],
  ['EL-1','EL-5'],['EX-1','EL-5'],
  ['EL-1','EL-7'],
  ['CA-1','CA-2'],['CA-1','CA-3'],
  ['CA-2','CA-4'],
  ['CA-1','CA-5'],['CA-3','CA-5'],['EX-4','CA-5'],
  ['CR-1','CR-3'],
  ['CR-2','CR-4'],
  ['CR-3','CR-5'],['CR-1','CR-5'],
  ['CR-2','CR-6'],['CR-4','CR-6'],['EL-5','CR-6'],
];

export const LEGENDARY_IDS: number[] = [144, 145, 146, 150, 151]; // Artikodin, Électhor, Sulfura, Mewtwo, Mew

// Les légendaires sont stériles (N = neutre). Les autres sont 50/50 M/F.
export function assignGender(pokemonId: number): 'M' | 'F' | 'N' {
  if (LEGENDARY_IDS.includes(pokemonId)) return 'N';
  return Math.random() < 0.5 ? 'M' : 'F';
}

// ── MULTIPLICATEURS D'APPÂT (capture) ────────────────────────────────
export const BAIT_CAPTURE_MULT: Record<string, number> = {
  bait_oran:   1.1,
  bait_sitrus: 1.15,
  bait_kika:   1.2,
  bait_floral: 1.1,
  bait_water:  1.1,
  bait_cave:   1.1,
  bait_night:  1.4, // seulement la nuit
  sweet:       1.15,
};

// ── CONSTANTES DE REPRODUCTION ───────────────────────────────────────
// Pour modifier les délais de jeu, c'est ici qu'il faut changer les valeurs.
export const BREED_COOLDOWN         = 2 * 60 * 60 * 1000;   // 2h (alias legacy)
export const BREED_COOLDOWN_MS      = 2 * 60 * 60 * 1000;   // 2h entre deux pontes
export const BREED_COOLDOWN_NID_MS  = 1.6 * 60 * 60 * 1000; // 1h36 avec Nid douillet crafté
export const BREED_MIN_HAPPINESS    = 0.5;   // bonheur minimum pour se reproduire (50%)
export const BREED_CHILD_HAPPINESS  = 0.8;   // bonheur initial du bébé éclos (80%)
export const HATCH_DURATION         = 2 * 60 * 60 * 1000;   // 2h (alias legacy)
export const HATCH_DURATION_MS      = 2 * 60 * 60 * 1000;   // 2h d'incubation
export const HATCH_DURATION_EL3_MS  = 1 * 60 * 60 * 1000;   // 1h avec la tech EL-3
export const HATCH_RETRY_DELAY_MS   = 5 * 60 * 1000;        // 5min entre les toasts "enclos plein"
export const RARE_FORM_PROBABILITY      = 0.05;  // 5% de chance d'œuf rare (avec EL-4)
export const RARE_FORM_DROP_MULTIPLIER  = 1.5;   // ×1.5 ressources pour les formes rares

export const BIOME_COLORS: Record<string, [string, string]> = {
  forest:   ['#a8c8a4', '#7ea089'],
  prairie:  ['#e6d2a8', '#c8a878'],
  meadow:   ['#b8c280', '#8aa05a'],
  cave:     ['#6e7383', '#4a4e5e'],
  swamp:    ['#8a9b8e', '#5e6b66'],
  shore:    ['#80c2b8', '#5a9b94'],
  coast:    ['#5a8ab0', '#3a6090'],
  mountain: ['#9aa0b0', '#6a7080'],
  volcano:  ['#d4895a', '#a85e3a'],
  ruins:    ['#8a7a8a', '#5a4e5a'],
};

export const BRANCH_COLOR: Record<string, string> = {
  exploration: '#5a7fb0', elevage: '#6a9b5a', capture: '#c96442', craft: '#d49a3a',
};

export const BRANCH_LABEL: Record<string, string> = {
  exploration: '🗺️ Exploration', elevage: '🧬 Élevage', capture: '🔮 Capture', craft: '⚗️ Craft',
};

export const WEATHER_FR: Record<string, string> = {
  sunny: 'Ciel clair', rainy: 'Pluie', misty: 'Brume', stormy: 'Tempête',
  windy: 'Vent', cloudy: 'Nuageux', snowy: 'Neige', ashes: 'Cendres', extreme_heat: 'Chaleur',
};

export const TYPE_COLORS: Record<string, string> = {
  normal: '#9b9684', fire: '#c95a3a', water: '#4d7eb0', electric: '#d4a82a',
  grass: '#6a9b5a', ice: '#7ab1bf', fighting: '#a85542', poison: '#8a5aa0',
  ground: '#b48a4d', flying: '#8aa3c8', psychic: '#c47798', bug: '#9a9c4a',
  rock: '#a09478', ghost: '#6e639a', dragon: '#5a6db0', dark: '#5a4f44',
  steel: '#9095a3', fairy: '#d49bb6',
};

export const TYPE_FR: Record<string, string> = {
  grass: 'Plante', fire: 'Feu', water: 'Eau', electric: 'Élec.', normal: 'Normal',
  poison: 'Poison', ground: 'Sol', rock: 'Roche', bug: 'Insecte', ghost: 'Spectre',
  dragon: 'Dragon', psychic: 'Psy', dark: 'Tén.', steel: 'Acier', fairy: 'Fée',
  ice: 'Glace', flying: 'Vol', fighting: 'Combat',
};

// ── HELPERS ──────────────────────────────────────────────────────────
export function xpToNextLevel(level: number): number {
  return level * 100;
}

export function fmtCountdown(s: number): string {
  if (s <= 0) return '0s';
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

export function biomeBg(id: string, alt = false): string {
  return (BIOME_COLORS[id] ?? ['#9b9684', '#6e6b62'])[alt ? 1 : 0];
}

export function sprite(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

export function spriteShiny(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${id}.png`;
}

export function spriteHome(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/${id}.png`;
}

export function getPokemon(id: number): PokemonEntry {
  return POKEDEX.find(p => p.id === id) ?? {
    id, name: `#${id}`, types: ['normal'], habitat: 'grassland',
    captureRate: 45, capture: 45, rarity: 'common', biomeId: 'prairie', dropResource: 'leaf',
  };
}

// ── Helpers craft (CR-2 / CR-6) ──────────────────────────────────────

export function getEffectiveIngredients(recipe: Recipe, cr2Active: boolean): Ingredient[] {
  if (!cr2Active || recipe.ingredients.length <= 1) return recipe.ingredients;
  let rarestIdx = 0;
  for (let i = 1; i < recipe.ingredients.length; i++) {
    if (recipe.ingredients[i].qty < recipe.ingredients[rarestIdx].qty) rarestIdx = i;
  }
  const rarestId = recipe.ingredients[rarestIdx].id;
  const result = recipe.ingredients.map(ing => ({ ...ing }));
  for (let i = 0; i < result.length; i++) {
    if (result[i].id !== rarestId && result[i].qty > 1) {
      result[i] = { ...result[i], qty: result[i].qty - 1 };
      break;
    }
  }
  return result;
}

export function getEffectiveOutput(recipe: Recipe, cr6Active: boolean): { id: string; qty: number } {
  if (!cr6Active) return recipe.output;
  return { ...recipe.output, qty: recipe.output.qty + 1 };
}
