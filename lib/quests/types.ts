/**
 * types.ts — Types partagés pour le système de quêtes et succès
 *
 * Ce fichier définit :
 *  - Les identifiants (ResourceId, BallId, BiomeId…) pour le typage fort
 *  - Objective : un critère mesurable (ex: capturer 5 Pokémon Eau)
 *  - Quest     : quête journalière/hebdo/principale avec objectifs + récompense
 *  - Achievement : succès permanent avec paliers bronze/silver/gold/platinum
 *  - GameEvent : union discriminée de tous les événements du bus
 *
 * Les contextes qui utilisent ces types :
 *  - lib/quests/quest-context.tsx  (QuestProvider)
 *  - lib/achievements/achievement-context.tsx (AchievementProvider)
 *  - lib/eventBus.ts (bus d'événements)
 */
import type { PokemonEntry } from '@/lib/data';

// ── Identifiants ──────────────────────────────────────────────────────

export type ResourceId =
  | 'oran' | 'sitrus' | 'pamtre' | 'kika' | 'peche' | 'viande' | 'nectar'
  | 'water' | 'seawater' | 'milk' | 'stone' | 'stardust' | 'shell' | 'leaf'
  | 'silk' | 'nut' | 'ecto' | 'ember' | 'spark' | 'feather' | 'mushroom'
  | 'bait_oran' | 'bait_sitrus' | 'bait_kika' | 'bait_floral' | 'bait_water'
  | 'bait_cave' | 'bait_night' | 'sweet'
  | 'waterer' | 'wat2' | 'feeder' | 'cushion' | 'nest' | 'ghostlamp';

export type BallId = 'pokeball' | 'superball' | 'hyperball' | 'nightball' | 'chronoball' | 'floreball';

export type ItemId = ResourceId | BallId;

export type BiomeId = 'forest' | 'prairie' | 'meadow' | 'swamp' | 'cave' | 'shore' | 'coast' | 'mountain' | 'volcano' | 'ruins';

export type Rarity = PokemonEntry['rarity'];

export type PokemonType =
  | 'grass' | 'fire' | 'water' | 'electric' | 'normal' | 'poison' | 'ground'
  | 'rock' | 'bug' | 'ghost' | 'dragon' | 'psychic' | 'dark' | 'steel'
  | 'fairy' | 'ice' | 'flying' | 'fighting';

export type Weather = 'sunny' | 'rainy' | 'misty' | 'stormy' | 'windy' | 'cloudy' | 'snowy' | 'ashes' | 'extreme_heat';

// ── Récompenses ───────────────────────────────────────────────────────

export type Reward = {
  xp?: number;
  items?: Partial<Record<ResourceId, number>>;
  balls?: Partial<Record<BallId, number>>;
  unlocks?: string[];
  cosmetic?: string;
};

// ── Objectifs ─────────────────────────────────────────────────────────

export type ObjectiveType =
  | 'capture_count'            // { count, filter?: { type?, rarity? } }
  | 'capture_in_biome'         // { biomeId, count }
  | 'capture_distinct_biomes'  // { count } — N biomes différents
  | 'capture_type'             // { type: PokemonType, count }
  | 'capture_distinct_types'   // { count } — N types différents
  | 'capture_rarity'           // { rarity, count, includeHigher?: boolean }
  | 'capture_with_ball'        // { ballId, count }
  | 'hatch_eggs'               // { count }
  | 'breed_species'            // { count, distinct?: boolean }
  | 'feed_pokemon'             // { count }
  | 'water_pokemon'            // { count }
  | 'harvest_resource'         // { resourceId?, count }
  | 'craft_item'               // { category?, count, recipeId?, recipeIds? }
  | 'happiness_threshold'      // { threshold, durationMinutes }
  | 'weather_capture'          // { weather, count }
  | 'time_window_capture'      // { startHour, endHour, count }
  | 'player_level'             // { level }
  | 'biome_unlocked'           // { biomeId }
  | 'pokedex_count'            // { count }
  | 'own_evolution_line'       // {} — posséder une famille complète
  | 'login_streak';            // { count }

export type Objective = {
  id: string;
  type: ObjectiveType;
  params: Record<string, unknown>;
  state?: Record<string, unknown>;  // runtime tracking (ex: visited biomes)
  current: number;
  target: number;
};

// ── Quêtes ────────────────────────────────────────────────────────────

export type QuestStatus = 'locked' | 'available' | 'active' | 'completed' | 'claimed' | 'expired';
export type QuestKind = 'daily' | 'weekly' | 'main';

export type Quest = {
  id: string;
  kind: QuestKind;
  title: string;
  description: string;
  objectives: Objective[];
  reward: Reward;
  status: QuestStatus;
  unlock?: {
    minPlayerLevel?: number;
    requiredQuestId?: string;
    requiredBiomeId?: string;
  };
  expiresAt?: number;
};

// ── Achievements ──────────────────────────────────────────────────────

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum';

export type AchievementPalier = {
  tier: AchievementTier;
  target: number;
  reward: Reward;
  unlocked: boolean;
  unlockedAt?: number;
  claimed: boolean;
};

export type Achievement = {
  id: string;
  category: 'capture' | 'biome' | 'breeding' | 'economy' | 'craft' | 'meta' | 'secret';
  title: string;
  description: string;
  hidden?: boolean;
  objective: Objective;
  paliers: AchievementPalier[];
  currentTier?: AchievementTier;
};

// ── Bus d'événements ──────────────────────────────────────────────────
// Union discriminée : chaque variante a un `type` unique + ses données.
// Pour ajouter un nouvel événement : ajouter une ligne ici, puis l'émettre
// dans game-context.tsx avec eventBus.emit({ type: 'mon_event', ... }).

export type GameEvent =
  | { type: 'pokemon_captured'; pokemonId: number; biomeId: BiomeId; ballId: BallId; weather: Weather; timestamp: number }
  | { type: 'egg_hatched'; pokemonId: number; timestamp: number }
  | { type: 'pokemon_fed'; pokemonId: number; count: number }
  | { type: 'pokemon_watered'; pokemonId: number; count: number }
  | { type: 'resource_harvested'; resourceId: ResourceId; amount: number }
  | { type: 'item_crafted'; recipeId: string; category: 'bait' | 'ball' | 'elevage'; outputQty: number }
  | { type: 'biome_unlocked'; biomeId: BiomeId }
  | { type: 'tech_unlocked'; nodeId: string }
  | { type: 'player_leveled_up'; level: number }
  | { type: 'pokemon_sold'; pokemonId: number }
  | { type: 'login'; streak: number }
  | { type: 'game_reset' };  // émis par login() pour réinitialiser quêtes et succès

// ── Helpers de construction ───────────────────────────────────────────

export function palier(tier: AchievementTier, target: number, reward: Reward): AchievementPalier {
  return { tier, target, reward, unlocked: false, claimed: false };
}

export function obj(
  id: string,
  type: ObjectiveType,
  target: number,
  params: Record<string, unknown> = {},
): Objective {
  return { id, type, params, current: 0, target };
}
