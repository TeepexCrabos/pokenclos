import { describe, it, expect } from 'vitest';
import {
  evaluateObjective,
  isQuestComplete,
  claimQuest,
  pickDailyQuests,
  pickWeeklyQuests,
  shouldResetDaily,
  shouldResetWeekly,
  seededShuffle,
} from '../questEngine';
import { obj } from '../types';
import type { GameEvent, Quest } from '../types';

// ── Fixtures ─────────────────────────────────────────────────────────

const captureEvent = (pokemonId: number, biomeId = 'prairie', ballId = 'pokeball', weather = 'sunny', hour = 12): GameEvent => ({
  type: 'pokemon_captured',
  pokemonId,
  biomeId: biomeId as GameEvent & { type: 'pokemon_captured' }['biomeId'],
  ballId: ballId as GameEvent & { type: 'pokemon_captured' }['ballId'],
  weather: weather as GameEvent & { type: 'pokemon_captured' }['weather'],
  timestamp: new Date(2024, 0, 15, hour, 0).getTime(),
});

const hatchEvent = (pokemonId: number): GameEvent => ({
  type: 'egg_hatched', pokemonId, timestamp: Date.now(),
});

const feedEvent = (pokemonId: number, count = 1): GameEvent => ({
  type: 'pokemon_fed', pokemonId, count,
});

const waterEvent = (pokemonId: number, count = 1): GameEvent => ({
  type: 'pokemon_watered', pokemonId, count,
});

const harvestEvent = (resourceId: string, amount: number): GameEvent => ({
  type: 'resource_harvested',
  resourceId: resourceId as GameEvent & { type: 'resource_harvested' }['resourceId'],
  amount,
});

const craftEvent = (recipeId: string, category: 'bait' | 'ball' | 'elevage', outputQty = 1): GameEvent => ({
  type: 'item_crafted', recipeId, category, outputQty,
});

// ── evaluateObjective ─────────────────────────────────────────────────

describe('evaluateObjective', () => {

  describe('capture_count', () => {
    it('increments on pokemon_captured', () => {
      const o = obj('t', 'capture_count', 5, { count: 5 });
      const result = evaluateObjective(o, captureEvent(16));
      expect(result.current).toBe(1);
    });
    it('returns same reference on non-matching event', () => {
      const o = obj('t', 'capture_count', 5, { count: 5 });
      const result = evaluateObjective(o, hatchEvent(1));
      expect(result).toBe(o);
    });
    it('filters by pokemon type', () => {
      const o = obj('t', 'capture_count', 3, { count: 3, filter: { type: 'fire' } });
      // Salamèche (#4) is fire type
      expect(evaluateObjective(o, captureEvent(4)).current).toBe(1);
      // Pikachu (#25) is electric
      expect(evaluateObjective(o, captureEvent(25))).toBe(o);
    });
    it('filters by pokemonId', () => {
      const o = obj('t', 'capture_count', 10, { count: 10, filter: { pokemonId: 129 } });
      expect(evaluateObjective(o, captureEvent(129)).current).toBe(1);
      expect(evaluateObjective(o, captureEvent(130))).toBe(o);
    });
    it('does not exceed target', () => {
      const o = { ...obj('t', 'capture_count', 1, { count: 1 }), current: 1 };
      expect(evaluateObjective(o, captureEvent(16))).toBe(o);
    });
  });

  describe('capture_in_biome', () => {
    it('increments when biome matches', () => {
      const o = obj('t', 'capture_in_biome', 3, { biomeId: 'forest', count: 3 });
      expect(evaluateObjective(o, captureEvent(10, 'forest')).current).toBe(1);
    });
    it('ignores different biome', () => {
      const o = obj('t', 'capture_in_biome', 3, { biomeId: 'forest', count: 3 });
      expect(evaluateObjective(o, captureEvent(16, 'prairie'))).toBe(o);
    });
  });

  describe('capture_distinct_biomes', () => {
    it('counts first visit to a biome', () => {
      const o = obj('t', 'capture_distinct_biomes', 5, { count: 5 });
      const r1 = evaluateObjective(o, captureEvent(16, 'prairie'));
      expect(r1.current).toBe(1);
      expect((r1.state!.visited as string[])).toContain('prairie');
    });
    it('ignores repeated biome', () => {
      const o = obj('t', 'capture_distinct_biomes', 5, { count: 5 });
      const r1 = evaluateObjective(o, captureEvent(16, 'prairie'));
      const r2 = evaluateObjective(r1, captureEvent(25, 'prairie'));
      expect(r2.current).toBe(1); // still 1
    });
    it('counts new biome after first', () => {
      const o = obj('t', 'capture_distinct_biomes', 5, { count: 5 });
      const r1 = evaluateObjective(o, captureEvent(16, 'prairie'));
      const r2 = evaluateObjective(r1, captureEvent(10, 'forest'));
      expect(r2.current).toBe(2);
    });
  });

  describe('capture_rarity', () => {
    it('matches exact rarity', () => {
      // Bulbizarre (#1) is uncommon
      const o = obj('t', 'capture_rarity', 1, { rarity: 'uncommon', count: 1 });
      expect(evaluateObjective(o, captureEvent(1)).current).toBe(1);
    });
    it('ignores lower rarity', () => {
      // Caterpie (#10) is very_common
      const o = obj('t', 'capture_rarity', 1, { rarity: 'uncommon', count: 1 });
      expect(evaluateObjective(o, captureEvent(10))).toBe(o);
    });
    it('includeHigher matches rare+ when min is rare', () => {
      // Florizarre (#3) is rare
      const o = obj('t', 'capture_rarity', 1, { rarity: 'rare', count: 1, includeHigher: true });
      expect(evaluateObjective(o, captureEvent(3)).current).toBe(1);
      // Mewtwo (#150) is legendary → also counts
      expect(evaluateObjective(o, captureEvent(150)).current).toBe(1);
    });
    it('includeHigher rejects below threshold', () => {
      const o = obj('t', 'capture_rarity', 1, { rarity: 'rare', count: 1, includeHigher: true });
      // Caterpie (#10) very_common → no
      expect(evaluateObjective(o, captureEvent(10))).toBe(o);
    });
  });

  describe('capture_with_ball', () => {
    it('matches specific ball', () => {
      const o = obj('t', 'capture_with_ball', 5, { ballId: 'superball', count: 5 });
      expect(evaluateObjective(o, captureEvent(1, 'forest', 'superball')).current).toBe(1);
      expect(evaluateObjective(o, captureEvent(1, 'forest', 'pokeball'))).toBe(o);
    });
    it('distinct mode counts each ball type once', () => {
      const o = obj('t', 'capture_with_ball', 6, { count: 6, distinct: true });
      const r1 = evaluateObjective(o, captureEvent(1, 'forest', 'pokeball'));
      expect(r1.current).toBe(1);
      const r2 = evaluateObjective(r1, captureEvent(1, 'forest', 'pokeball'));
      expect(r2.current).toBe(1); // same ball, no increment
      const r3 = evaluateObjective(r2, captureEvent(1, 'forest', 'superball'));
      expect(r3.current).toBe(2);
    });
  });

  describe('capture_type', () => {
    it('matches grass type (Bulbizarre #1)', () => {
      const o = obj('t', 'capture_type', 5, { type: 'grass', count: 5 });
      expect(evaluateObjective(o, captureEvent(1)).current).toBe(1);
    });
    it('ignores wrong type', () => {
      const o = obj('t', 'capture_type', 5, { type: 'fire', count: 5 });
      expect(evaluateObjective(o, captureEvent(1))).toBe(o); // Bulbizarre is grass/poison
    });
  });

  describe('capture_distinct_types', () => {
    it('counts new type per capture', () => {
      const o = obj('t', 'capture_distinct_types', 6, { count: 6 });
      // Pikachu (#25) electric
      const r1 = evaluateObjective(o, captureEvent(25));
      expect(r1.current).toBe(1);
      // Salamèche (#4) fire — new type
      const r2 = evaluateObjective(r1, captureEvent(4));
      expect(r2.current).toBe(2);
      // Pikachu again — electric already seen
      const r3 = evaluateObjective(r2, captureEvent(25));
      expect(r3.current).toBe(2);
    });
  });

  describe('hatch_eggs', () => {
    it('increments on egg_hatched', () => {
      const o = obj('t', 'hatch_eggs', 5, { count: 5 });
      expect(evaluateObjective(o, hatchEvent(1)).current).toBe(1);
    });
    it('ignores capture event', () => {
      const o = obj('t', 'hatch_eggs', 5, { count: 5 });
      expect(evaluateObjective(o, captureEvent(1))).toBe(o);
    });
  });

  describe('breed_species', () => {
    it('distinct mode counts each species once', () => {
      const o = obj('t', 'breed_species', 10, { count: 10, distinct: true });
      const r1 = evaluateObjective(o, hatchEvent(1));
      expect(r1.current).toBe(1);
      const r2 = evaluateObjective(r1, hatchEvent(1)); // same species
      expect(r2.current).toBe(1);
      const r3 = evaluateObjective(r2, hatchEvent(4)); // different
      expect(r3.current).toBe(2);
    });
    it('non-distinct counts every hatch', () => {
      const o = obj('t', 'breed_species', 10, { count: 10 });
      const r1 = evaluateObjective(o, hatchEvent(1));
      const r2 = evaluateObjective(r1, hatchEvent(1));
      expect(r2.current).toBe(2);
    });
  });

  describe('feed_pokemon / water_pokemon', () => {
    it('feed: increments by count', () => {
      const o = obj('t', 'feed_pokemon', 10, { count: 10 });
      expect(evaluateObjective(o, feedEvent(1, 3)).current).toBe(3);
    });
    it('water: increments by count', () => {
      const o = obj('t', 'water_pokemon', 8, { count: 8 });
      expect(evaluateObjective(o, waterEvent(1, 2)).current).toBe(2);
    });
    it('feed ignores water event', () => {
      const o = obj('t', 'feed_pokemon', 10, { count: 10 });
      expect(evaluateObjective(o, waterEvent(1))).toBe(o);
    });
  });

  describe('harvest_resource', () => {
    it('counts all resources when no filter', () => {
      const o = obj('t', 'harvest_resource', 20, { count: 20 });
      expect(evaluateObjective(o, harvestEvent('stone', 5)).current).toBe(5);
    });
    it('filters by resourceId', () => {
      const o = obj('t', 'harvest_resource', 20, { resourceId: 'ember', count: 20 });
      expect(evaluateObjective(o, harvestEvent('ember', 3)).current).toBe(3);
      expect(evaluateObjective(o, harvestEvent('stone', 5))).toBe(o);
    });
    it('clamps at target', () => {
      const o = obj('t', 'harvest_resource', 10, { count: 10 });
      expect(evaluateObjective(o, harvestEvent('stone', 50)).current).toBe(10);
    });
  });

  describe('craft_item', () => {
    it('matches by category', () => {
      const o = obj('t', 'craft_item', 3, { category: 'bait', count: 3 });
      expect(evaluateObjective(o, craftEvent('bait_oran', 'bait', 1)).current).toBe(1);
      expect(evaluateObjective(o, craftEvent('pokeball', 'ball', 3))).toBe(o);
    });
    it('matches by recipeIds list', () => {
      const o = obj('t', 'craft_item', 1, { recipeIds: ['bait_night', 'sweet', 'bait_kika'], count: 1 });
      expect(evaluateObjective(o, craftEvent('bait_night', 'bait', 1)).current).toBe(1);
      expect(evaluateObjective(o, craftEvent('bait_oran',  'bait', 1))).toBe(o);
    });
    it('distinct mode counts each recipe once', () => {
      const o = obj('t', 'craft_item', 3, { count: 3, distinct: true });
      const r1 = evaluateObjective(o, craftEvent('bait_oran', 'bait', 1));
      const r2 = evaluateObjective(r1, craftEvent('bait_oran', 'bait', 1)); // same
      expect(r2.current).toBe(1);
      const r3 = evaluateObjective(r2, craftEvent('pokeball', 'ball', 1));
      expect(r3.current).toBe(2);
    });
    it('adds outputQty when not distinct', () => {
      const o = obj('t', 'craft_item', 10, { category: 'ball', count: 10 });
      expect(evaluateObjective(o, craftEvent('pokeball', 'ball', 3)).current).toBe(3);
    });
  });

  describe('weather_capture', () => {
    it('matches rainy weather', () => {
      const o = obj('t', 'weather_capture', 3, { weather: 'rainy', count: 3 });
      expect(evaluateObjective(o, captureEvent(1, 'prairie', 'pokeball', 'rainy')).current).toBe(1);
      expect(evaluateObjective(o, captureEvent(1, 'prairie', 'pokeball', 'sunny'))).toBe(o);
    });
  });

  describe('time_window_capture', () => {
    it('night window 20h–6h: hour=21 matches', () => {
      const o = obj('t', 'time_window_capture', 2, { startHour: 20, endHour: 6, count: 2 });
      expect(evaluateObjective(o, captureEvent(1, 'prairie', 'pokeball', 'sunny', 21)).current).toBe(1);
    });
    it('night window 20h–6h: hour=3 matches (wraps)', () => {
      const o = obj('t', 'time_window_capture', 2, { startHour: 20, endHour: 6, count: 2 });
      expect(evaluateObjective(o, captureEvent(1, 'prairie', 'pokeball', 'sunny', 3)).current).toBe(1);
    });
    it('night window 20h–6h: hour=10 does not match', () => {
      const o = obj('t', 'time_window_capture', 2, { startHour: 20, endHour: 6, count: 2 });
      expect(evaluateObjective(o, captureEvent(1, 'prairie', 'pokeball', 'sunny', 10))).toBe(o);
    });
    it('dawn window 6h–9h: hour=7 matches', () => {
      const o = obj('t', 'time_window_capture', 1, { startHour: 6, endHour: 9, count: 1 });
      expect(evaluateObjective(o, captureEvent(1, 'prairie', 'pokeball', 'sunny', 7)).current).toBe(1);
    });
    it('dawn window 6h–9h: hour=5 does not match', () => {
      const o = obj('t', 'time_window_capture', 1, { startHour: 6, endHour: 9, count: 1 });
      expect(evaluateObjective(o, captureEvent(1, 'prairie', 'pokeball', 'sunny', 5))).toBe(o);
    });
  });

  describe('player_level', () => {
    it('increments when level reached', () => {
      const o = obj('t', 'player_level', 1, { level: 5 });
      const ev: GameEvent = { type: 'player_leveled_up', level: 5 };
      expect(evaluateObjective(o, ev).current).toBe(1);
    });
    it('ignores lower level', () => {
      const o = obj('t', 'player_level', 1, { level: 5 });
      const ev: GameEvent = { type: 'player_leveled_up', level: 3 };
      expect(evaluateObjective(o, ev)).toBe(o);
    });
  });

  describe('biome_unlocked', () => {
    it('increments when matching biome unlocked', () => {
      const o = obj('t', 'biome_unlocked', 1, { biomeId: 'cave' });
      const ev: GameEvent = { type: 'biome_unlocked', biomeId: 'cave' };
      expect(evaluateObjective(o, ev).current).toBe(1);
    });
    it('ignores different biome', () => {
      const o = obj('t', 'biome_unlocked', 1, { biomeId: 'cave' });
      const ev: GameEvent = { type: 'biome_unlocked', biomeId: 'meadow' };
      expect(evaluateObjective(o, ev)).toBe(o);
    });
  });

  describe('login_streak', () => {
    it('sets current to streak value', () => {
      const o = obj('t', 'login_streak', 7, { count: 7 });
      const ev: GameEvent = { type: 'login', streak: 4 };
      expect(evaluateObjective(o, ev).current).toBe(4);
    });
    it('clamps at target', () => {
      const o = obj('t', 'login_streak', 7, { count: 7 });
      const ev: GameEvent = { type: 'login', streak: 30 };
      expect(evaluateObjective(o, ev).current).toBe(7);
    });
  });

});

// ── isQuestComplete ───────────────────────────────────────────────────

describe('isQuestComplete', () => {
  const base: Quest = {
    id: 'q', kind: 'daily', title: '', description: '',
    objectives: [], reward: {}, status: 'active',
  };

  it('returns true when all objectives met', () => {
    const q: Quest = { ...base, objectives: [{ ...obj('a', 'capture_count', 3, {}), current: 3 }] };
    expect(isQuestComplete(q)).toBe(true);
  });
  it('returns false when one objective pending', () => {
    const q: Quest = {
      ...base,
      objectives: [
        { ...obj('a', 'capture_count', 3, {}), current: 3 },
        { ...obj('b', 'hatch_eggs', 1, {}), current: 0 },
      ],
    };
    expect(isQuestComplete(q)).toBe(false);
  });
});

// ── claimQuest ────────────────────────────────────────────────────────

describe('claimQuest', () => {
  const base: Quest = {
    id: 'q', kind: 'daily', title: '', description: '',
    objectives: [{ ...obj('a', 'capture_count', 1, {}), current: 1 }],
    reward: { xp: 100, items: { leaf: 2 } },
    status: 'active',
  };

  it('returns claimed quest and reward when complete', () => {
    const { newQuest, granted } = claimQuest(base);
    expect(newQuest.status).toBe('claimed');
    expect(granted.xp).toBe(100);
    expect(granted.items?.leaf).toBe(2);
  });
  it('returns unchanged quest when not complete', () => {
    const q: Quest = { ...base, objectives: [{ ...obj('a', 'capture_count', 3, {}), current: 1 }] };
    const { newQuest, granted } = claimQuest(q);
    expect(newQuest).toBe(q);
    expect(granted).toEqual({});
  });
  it('returns unchanged when already claimed', () => {
    const q: Quest = { ...base, status: 'claimed' };
    const { newQuest } = claimQuest(q);
    expect(newQuest).toBe(q);
  });
});

// ── pickDailyQuests ───────────────────────────────────────────────────

describe('pickDailyQuests', () => {
  it('is deterministic with same seed', () => {
    const pool: Quest[] = Array.from({ length: 10 }, (_, i) => ({
      id: `q${i}`, kind: 'daily' as const, title: `Q${i}`, description: '',
      objectives: [], reward: {}, status: 'available' as const,
    }));
    const player = { level: 5, unlockedBiomes: ['forest', 'prairie'], completedQuestIds: [] };
    const a = pickDailyQuests(pool, player, 42);
    const b = pickDailyQuests(pool, player, 42);
    expect(a.map(q => q.id)).toEqual(b.map(q => q.id));
  });
  it('returns different order with different seed', () => {
    const pool: Quest[] = Array.from({ length: 10 }, (_, i) => ({
      id: `q${i}`, kind: 'daily' as const, title: `Q${i}`, description: '',
      objectives: [], reward: {}, status: 'available' as const,
    }));
    const player = { level: 5, unlockedBiomes: ['forest', 'prairie'], completedQuestIds: [] };
    const a = pickDailyQuests(pool, player, 42);
    const b = pickDailyQuests(pool, player, 99);
    expect(a.map(q => q.id)).not.toEqual(b.map(q => q.id));
  });
  it('filters out quests requiring locked biomes', () => {
    const pool: Quest[] = [
      { id: 'a', kind: 'daily', title: '', description: '', objectives: [], reward: {}, status: 'available' },
      { id: 'b', kind: 'daily', title: '', description: '', objectives: [], reward: {}, status: 'available', unlock: { requiredBiomeId: 'cave' } },
    ];
    const player = { level: 5, unlockedBiomes: ['forest', 'prairie'], completedQuestIds: [] };
    const result = pickDailyQuests(pool, player, 1);
    expect(result.every(q => q.id !== 'b')).toBe(true);
  });
  it('picked quests have status active', () => {
    const pool: Quest[] = [{ id: 'a', kind: 'daily', title: '', description: '', objectives: [], reward: {}, status: 'available' }];
    const player = { level: 1, unlockedBiomes: [], completedQuestIds: [] };
    const result = pickDailyQuests(pool, player, 1);
    expect(result.every(q => q.status === 'active')).toBe(true);
  });
  it('resets objective current to 0', () => {
    const pool: Quest[] = [{
      id: 'a', kind: 'daily', title: '', description: '',
      objectives: [{ ...obj('o', 'capture_count', 3, {}), current: 2 }],
      reward: {}, status: 'available',
    }];
    const player = { level: 1, unlockedBiomes: [], completedQuestIds: [] };
    const result = pickDailyQuests(pool, player, 1);
    expect(result[0].objectives[0].current).toBe(0);
  });
});

describe('pickWeeklyQuests', () => {
  it('returns 2–3 quests', () => {
    const pool: Quest[] = Array.from({ length: 8 }, (_, i) => ({
      id: `q${i}`, kind: 'weekly' as const, title: '', description: '',
      objectives: [], reward: {}, status: 'available' as const,
    }));
    const player = { level: 10, unlockedBiomes: [], completedQuestIds: [] };
    const result = pickWeeklyQuests(pool, player, 7);
    expect(result.length).toBeGreaterThanOrEqual(2);
    expect(result.length).toBeLessThanOrEqual(3);
  });
});

// ── seededShuffle ─────────────────────────────────────────────────────

describe('seededShuffle', () => {
  it('preserves all elements', () => {
    const arr = [1, 2, 3, 4, 5];
    const result = seededShuffle(arr, 42);
    expect(result.sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it('does not mutate original', () => {
    const arr = [1, 2, 3];
    seededShuffle(arr, 1);
    expect(arr).toEqual([1, 2, 3]);
  });
  it('is deterministic', () => {
    const arr = [1, 2, 3, 4, 5, 6, 7];
    expect(seededShuffle(arr, 123)).toEqual(seededShuffle(arr, 123));
  });
});

// ── Reset timing ──────────────────────────────────────────────────────

describe('shouldResetDaily', () => {
  // Monday Jan 15 2024, 10:00 local
  const now = new Date(2024, 0, 15, 10, 0).getTime();

  it('should reset when lastReset is before today 6h', () => {
    const lastReset = new Date(2024, 0, 14, 20, 0).getTime(); // yesterday 20h
    expect(shouldResetDaily(now, lastReset)).toBe(true);
  });
  it('should NOT reset when lastReset is after today 6h', () => {
    const lastReset = new Date(2024, 0, 15, 7, 0).getTime(); // today 7h
    expect(shouldResetDaily(now, lastReset)).toBe(false);
  });
  it('should reset when lastReset is exactly at today 6h minus 1ms', () => {
    const lastReset = new Date(2024, 0, 15, 6, 0).getTime() - 1;
    expect(shouldResetDaily(now, lastReset)).toBe(true);
  });
});

describe('shouldResetWeekly', () => {
  // Wednesday Jan 17 2024, 10:00 — current week's Monday was Jan 15 6h
  const now = new Date(2024, 0, 17, 10, 0).getTime();

  it('should reset when lastReset is before this Monday 6h', () => {
    const lastReset = new Date(2024, 0, 14, 12, 0).getTime(); // Sunday
    expect(shouldResetWeekly(now, lastReset)).toBe(true);
  });
  it('should NOT reset when lastReset is after this Monday 6h', () => {
    const lastReset = new Date(2024, 0, 15, 8, 0).getTime(); // Monday 8h
    expect(shouldResetWeekly(now, lastReset)).toBe(false);
  });
});
