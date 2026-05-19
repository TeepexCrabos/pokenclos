import { POKEDEX } from '@/lib/data';
import type { GameEvent, Objective, Quest, QuestStatus, Reward, BiomeId, PokemonType, Rarity } from './types';

// ── Helpers ────────────────────────────────────────────────────────────

const RARITY_ORDER: Rarity[] = ['very_common', 'common', 'uncommon', 'rare', 'very_rare', 'legendary'];

function rarityIndex(r: Rarity): number {
  return RARITY_ORDER.indexOf(r);
}

function inTimeWindow(hour: number, start: number, end: number): boolean {
  if (start <= end) return hour >= start && hour < end;
  return hour >= start || hour < end; // wraps around midnight (e.g. 20h–6h)
}

// ── evaluateObjective ─────────────────────────────────────────────────

export function evaluateObjective(objective: Objective, event: GameEvent): Objective {
  const { type, params, current, target } = objective;
  if (current >= target) return objective;

  let delta = 0;
  let newState: Record<string, unknown> | undefined = objective.state;

  switch (type) {

    case 'capture_count': {
      if (event.type !== 'pokemon_captured') break;
      const filter = params.filter as { type?: PokemonType; rarity?: Rarity; pokemonId?: number } | undefined;
      if (filter) {
        const pokemon = POKEDEX.find(p => p.id === event.pokemonId);
        if (!pokemon) break;
        if (filter.pokemonId !== undefined && pokemon.id !== filter.pokemonId) break;
        if (filter.type   !== undefined && !pokemon.types.includes(filter.type)) break;
        if (filter.rarity !== undefined && pokemon.rarity !== filter.rarity) break;
      }
      delta = 1;
      break;
    }

    case 'capture_in_biome': {
      if (event.type !== 'pokemon_captured') break;
      if (event.biomeId === params.biomeId) delta = 1;
      break;
    }

    case 'capture_distinct_biomes': {
      if (event.type !== 'pokemon_captured') break;
      const visited = ((newState?.visited ?? []) as BiomeId[]).slice();
      if (!visited.includes(event.biomeId)) {
        visited.push(event.biomeId);
        newState = { ...newState, visited };
        delta = 1;
      }
      break;
    }

    case 'capture_type': {
      if (event.type !== 'pokemon_captured') break;
      const pokemon = POKEDEX.find(p => p.id === event.pokemonId);
      if (pokemon?.types.includes(params.type as string)) delta = 1;
      break;
    }

    case 'capture_distinct_types': {
      if (event.type !== 'pokemon_captured') break;
      const pokemon = POKEDEX.find(p => p.id === event.pokemonId);
      if (!pokemon) break;
      const visited = ((newState?.visited ?? []) as PokemonType[]).slice();
      let added = false;
      for (const t of pokemon.types as PokemonType[]) {
        if (!visited.includes(t)) { visited.push(t); added = true; break; }
      }
      if (added) { newState = { ...newState, visited }; delta = 1; }
      break;
    }

    case 'capture_rarity': {
      if (event.type !== 'pokemon_captured') break;
      const pokemon = POKEDEX.find(p => p.id === event.pokemonId);
      if (!pokemon) break;
      const minRarity = params.rarity as Rarity;
      const includeHigher = params.includeHigher as boolean | undefined;
      const pass = includeHigher
        ? rarityIndex(pokemon.rarity) >= rarityIndex(minRarity)
        : pokemon.rarity === minRarity;
      if (pass) delta = 1;
      break;
    }

    case 'capture_with_ball': {
      if (event.type !== 'pokemon_captured') break;
      if (params.distinct) {
        const visited = ((newState?.visited ?? []) as string[]).slice();
        if (!visited.includes(event.ballId)) {
          visited.push(event.ballId);
          newState = { ...newState, visited };
          delta = 1;
        }
      } else {
        if (event.ballId === params.ballId) delta = 1;
      }
      break;
    }

    case 'hatch_eggs': {
      if (event.type !== 'egg_hatched') break;
      delta = 1;
      break;
    }

    case 'breed_species': {
      if (event.type !== 'egg_hatched') break;
      if (params.distinct) {
        const visited = ((newState?.visited ?? []) as number[]).slice();
        if (!visited.includes(event.pokemonId)) {
          visited.push(event.pokemonId);
          newState = { ...newState, visited };
          delta = 1;
        }
      } else {
        delta = 1;
      }
      break;
    }

    case 'feed_pokemon': {
      if (event.type !== 'pokemon_fed') break;
      delta = event.count;
      break;
    }

    case 'water_pokemon': {
      if (event.type !== 'pokemon_watered') break;
      delta = event.count;
      break;
    }

    case 'harvest_resource': {
      if (event.type !== 'resource_harvested') break;
      const rid = params.resourceId as string | undefined;
      if (rid && event.resourceId !== rid) break;
      delta = event.amount;
      break;
    }

    case 'craft_item': {
      if (event.type !== 'item_crafted') break;
      const category  = params.category  as string   | undefined;
      const recipeId  = params.recipeId  as string   | undefined;
      const recipeIds = params.recipeIds as string[] | undefined;
      if (category  && event.category  !== category) break;
      if (recipeId  && event.recipeId  !== recipeId) break;
      if (recipeIds && !recipeIds.includes(event.recipeId)) break;
      if (params.distinct) {
        const visited = ((newState?.visited ?? []) as string[]).slice();
        if (!visited.includes(event.recipeId)) {
          visited.push(event.recipeId);
          newState = { ...newState, visited };
          delta = 1;
        }
      } else {
        delta = event.outputQty;
      }
      break;
    }

    case 'weather_capture': {
      if (event.type !== 'pokemon_captured') break;
      if (event.weather === params.weather) delta = 1;
      break;
    }

    case 'time_window_capture': {
      if (event.type !== 'pokemon_captured') break;
      const hour = new Date(event.timestamp).getHours();
      if (inTimeWindow(hour, params.startHour as number, params.endHour as number)) delta = 1;
      break;
    }

    case 'player_level': {
      if (event.type !== 'player_leveled_up') break;
      if (event.level >= (params.level as number)) delta = 1;
      break;
    }

    case 'biome_unlocked': {
      if (event.type !== 'biome_unlocked') break;
      if (!params.biomeId || event.biomeId === params.biomeId) delta = 1;
      break;
    }

    case 'login_streak': {
      if (event.type !== 'login') break;
      // Set current directly to the streak value (not additive)
      return { ...objective, current: Math.min(target, event.streak), state: newState };
    }

    // State-based: updated by context, not events
    case 'pokedex_count':
    case 'happiness_threshold':
    case 'own_evolution_line':
      break;
  }

  if (delta === 0 && newState === objective.state) return objective; // reference stability
  return { ...objective, current: Math.min(target, current + delta), state: newState };
}

// ── Quest helpers ──────────────────────────────────────────────────────

export function isQuestComplete(quest: Quest): boolean {
  return quest.objectives.every(o => o.current >= o.target);
}

export function claimQuest(quest: Quest): { newQuest: Quest; granted: Reward } {
  if (!isQuestComplete(quest) || quest.status === 'claimed') {
    return { newQuest: quest, granted: {} };
  }
  return { newQuest: { ...quest, status: 'claimed' }, granted: quest.reward };
}

export function initQuest(def: Quest, forceStatus?: QuestStatus): Quest {
  return {
    ...def,
    objectives: def.objectives.map(o => ({ ...o, current: 0, state: undefined })),
    status: forceStatus ?? def.status,
    expiresAt: undefined,
  };
}

// ── Quest selection ────────────────────────────────────────────────────

export type PlayerState = {
  level: number;
  unlockedBiomes: string[];
  completedQuestIds: string[];
};

function isQuestEligible(quest: Quest, player: PlayerState): boolean {
  const { unlock } = quest;
  if (!unlock) return true;
  if (unlock.minPlayerLevel   !== undefined && player.level < unlock.minPlayerLevel) return false;
  if (unlock.requiredQuestId  && !player.completedQuestIds.includes(unlock.requiredQuestId)) return false;
  if (unlock.requiredBiomeId  && !player.unlockedBiomes.includes(unlock.requiredBiomeId)) return false;
  return true;
}

export function seededShuffle<T>(arr: T[], seed: number): T[] {
  const a = arr.slice();
  let s = seed >>> 0;
  for (let i = a.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pickDailyQuests(pool: Quest[], player: PlayerState, seed: number): Quest[] {
  const eligible = pool.filter(q => isQuestEligible(q, player));
  const shuffled = seededShuffle(eligible, seed);
  const count = Math.min(5, Math.max(3, shuffled.length));
  return shuffled.slice(0, count).map(q => initQuest(q, 'active'));
}

export function pickWeeklyQuests(pool: Quest[], player: PlayerState, seed: number): Quest[] {
  const eligible = pool.filter(q => isQuestEligible(q, player));
  const shuffled = seededShuffle(eligible, seed);
  const count = Math.min(3, Math.max(2, shuffled.length));
  return shuffled.slice(0, count).map(q => initQuest(q, 'active'));
}

// ── Reset timing ──────────────────────────────────────────────────────

function get6hMs(ts: number): number {
  const d = new Date(ts);
  d.setHours(6, 0, 0, 0);
  return d.getTime();
}

export function shouldResetDaily(now: number, lastReset: number): boolean {
  const today6h = get6hMs(now);
  if (now < today6h) {
    // Currently before 6h — reset if lastReset is before yesterday's 6h
    return lastReset < today6h - 86_400_000;
  }
  return lastReset < today6h;
}

export function shouldResetWeekly(now: number, lastReset: number): boolean {
  function monday6h(ts: number): number {
    const d = new Date(ts);
    const daysToMon = (d.getDay() + 6) % 7; // days since last Monday
    d.setDate(d.getDate() - daysToMon);
    d.setHours(6, 0, 0, 0);
    return d.getTime();
  }
  return lastReset < monday6h(now);
}
