import { describe, it, expect } from 'vitest';
import { evaluateAchievement, claimTier, getPendingClaims, setAchievementCurrent } from '../achievementEngine';
import type { Achievement, AchievementPalier, GameEvent } from '@/lib/quests/types';

// ── Helpers ────────────────────────────────────────────────────────────

function makePalier(tier: AchievementPalier['tier'], target: number): AchievementPalier {
  return { tier, target, reward: { xp: 10 }, unlocked: false, claimed: false };
}

function makeAch(overrides: Partial<Achievement> = {}): Achievement {
  return {
    id: 'test_ach',
    category: 'capture',
    title: 'Test',
    description: 'Test achievement',
    objective: { id: 'obj1', type: 'capture_count', params: {}, current: 0, target: 100 },
    paliers: [
      makePalier('bronze', 10),
      makePalier('silver', 25),
      makePalier('gold', 50),
      makePalier('platinum', 100),
    ],
    currentTier: undefined,
    ...overrides,
  };
}

const captureEvent: GameEvent = {
  type: 'pokemon_captured',
  pokemonId: 16,
  biomeId: 'prairie',
  ballId: 'pokeball',
  weather: 'sunny',
  timestamp: Date.now(),
};

// ── evaluateAchievement ───────────────────────────────────────────────

describe('evaluateAchievement', () => {
  it('returns same reference when event does not match', () => {
    const ach = makeAch();
    const event: GameEvent = { type: 'egg_hatched', pokemonId: 1, timestamp: Date.now() };
    const result = evaluateAchievement(ach, event);
    expect(result).toBe(ach);
  });

  it('increments objective and does not unlock below threshold', () => {
    const ach = makeAch();
    const result = evaluateAchievement(ach, captureEvent);
    expect(result.objective.current).toBe(1);
    expect(result.paliers[0].unlocked).toBe(false);
    expect(result.currentTier).toBeUndefined();
  });

  it('unlocks bronze palier when threshold reached', () => {
    const ach = makeAch({
      objective: { id: 'obj1', type: 'capture_count', params: {}, current: 9, target: 100 },
    });
    const result = evaluateAchievement(ach, captureEvent);
    expect(result.objective.current).toBe(10);
    expect(result.paliers[0].unlocked).toBe(true);
    expect(result.paliers[0].unlockedAt).toBeDefined();
    expect(result.currentTier).toBe('bronze');
    // Higher tiers still locked
    expect(result.paliers[1].unlocked).toBe(false);
  });

  it('unlocks multiple paliers if a big jump crosses several thresholds', () => {
    // Start at 24, one capture brings to 25 (crosses bronze 10 AND silver 25)
    // But bronze was already unlocked from before
    const ach = makeAch({
      objective: { id: 'obj1', type: 'capture_count', params: {}, current: 24, target: 100 },
      paliers: [
        { ...makePalier('bronze', 10), unlocked: true, unlockedAt: 1000, claimed: false },
        makePalier('silver', 25),
        makePalier('gold', 50),
        makePalier('platinum', 100),
      ],
      currentTier: 'bronze',
    });
    const result = evaluateAchievement(ach, captureEvent);
    expect(result.objective.current).toBe(25);
    expect(result.paliers[1].unlocked).toBe(true);
    expect(result.currentTier).toBe('silver');
  });

  it('sets unlockedAt timestamp on newly unlocked paliers', () => {
    const now = 9999999;
    const ach = makeAch({
      objective: { id: 'obj1', type: 'capture_count', params: {}, current: 9, target: 100 },
    });
    const result = evaluateAchievement(ach, captureEvent, now);
    expect(result.paliers[0].unlockedAt).toBe(now);
  });

  it('does not mutate already-unlocked paliers', () => {
    const originalPalier = { ...makePalier('bronze', 10), unlocked: true, unlockedAt: 42 };
    const ach = makeAch({
      objective: { id: 'obj1', type: 'capture_count', params: {}, current: 11, target: 100 },
      paliers: [originalPalier, makePalier('silver', 25), makePalier('gold', 50), makePalier('platinum', 100)],
      currentTier: 'bronze',
    });
    const result = evaluateAchievement(ach, captureEvent);
    expect(result.paliers[0].unlockedAt).toBe(42);
  });

  it('caps objective at target', () => {
    const ach = makeAch({
      objective: { id: 'obj1', type: 'capture_count', params: {}, current: 99, target: 100 },
      paliers: [
        { ...makePalier('bronze', 10), unlocked: true, unlockedAt: 1 },
        { ...makePalier('silver', 25), unlocked: true, unlockedAt: 1 },
        { ...makePalier('gold', 50), unlocked: true, unlockedAt: 1 },
        makePalier('platinum', 100),
      ],
      currentTier: 'gold',
    });
    const result = evaluateAchievement(ach, captureEvent);
    expect(result.objective.current).toBe(100);
    expect(result.paliers[3].unlocked).toBe(true);
    expect(result.currentTier).toBe('platinum');
  });

  it('returns same reference when objective already at target', () => {
    const ach = makeAch({
      objective: { id: 'obj1', type: 'capture_count', params: {}, current: 100, target: 100 },
    });
    const result = evaluateAchievement(ach, captureEvent);
    expect(result).toBe(ach);
  });

  it('hidden achievements still track progress', () => {
    const ach = makeAch({ hidden: true });
    const result = evaluateAchievement(ach, captureEvent);
    expect(result.objective.current).toBe(1);
  });

  it('currentTier reflects highest unlocked tier', () => {
    const ach = makeAch({
      objective: { id: 'obj1', type: 'capture_count', params: {}, current: 49, target: 100 },
      paliers: [
        { ...makePalier('bronze', 10), unlocked: true, unlockedAt: 1 },
        { ...makePalier('silver', 25), unlocked: true, unlockedAt: 1 },
        makePalier('gold', 50),
        makePalier('platinum', 100),
      ],
      currentTier: 'silver',
    });
    const result = evaluateAchievement(ach, captureEvent);
    expect(result.currentTier).toBe('gold');
  });
});

// ── claimTier ──────────────────────────────────────────────────────────

describe('claimTier', () => {
  it('claims an unlocked unclaimed palier', () => {
    const ach = makeAch({
      paliers: [
        { ...makePalier('bronze', 10), unlocked: true, unlockedAt: 1 },
        makePalier('silver', 25),
        makePalier('gold', 50),
        makePalier('platinum', 100),
      ],
      currentTier: 'bronze',
    });
    const { newAch, granted } = claimTier(ach, 'bronze');
    expect(newAch.paliers[0].claimed).toBe(true);
    expect(granted).toEqual({ xp: 10 });
  });

  it('returns empty reward if palier not yet unlocked', () => {
    const ach = makeAch();
    const { newAch, granted } = claimTier(ach, 'bronze');
    expect(newAch).toBe(ach);
    expect(granted).toEqual({});
  });

  it('returns empty reward if palier already claimed', () => {
    const ach = makeAch({
      paliers: [
        { ...makePalier('bronze', 10), unlocked: true, unlockedAt: 1, claimed: true },
        makePalier('silver', 25),
        makePalier('gold', 50),
        makePalier('platinum', 100),
      ],
    });
    const { newAch, granted } = claimTier(ach, 'bronze');
    expect(newAch).toBe(ach);
    expect(granted).toEqual({});
  });

  it('does not affect other paliers when claiming one', () => {
    const ach = makeAch({
      paliers: [
        { ...makePalier('bronze', 10), unlocked: true, unlockedAt: 1 },
        { ...makePalier('silver', 25), unlocked: true, unlockedAt: 2 },
        makePalier('gold', 50),
        makePalier('platinum', 100),
      ],
      currentTier: 'silver',
    });
    const { newAch } = claimTier(ach, 'bronze');
    expect(newAch.paliers[1].claimed).toBe(false);
    expect(newAch.paliers[0].claimed).toBe(true);
  });

  it('returns the correct reward object', () => {
    const reward = { xp: 500, balls: { superball: 3 } as Record<string, number> };
    const ach = makeAch({
      paliers: [
        { tier: 'gold', target: 50, reward, unlocked: true, unlockedAt: 1, claimed: false },
      ].concat([makePalier('bronze', 10), makePalier('silver', 25), makePalier('platinum', 100)]) as AchievementPalier[],
    });
    const achWithGold = {
      ...ach,
      paliers: [
        { tier: 'gold' as const, target: 50, reward, unlocked: true, unlockedAt: 1, claimed: false },
        makePalier('bronze', 10),
        makePalier('silver', 25),
        makePalier('platinum', 100),
      ],
    };
    const { granted } = claimTier(achWithGold, 'gold');
    expect(granted).toEqual(reward);
  });
});

// ── getPendingClaims ───────────────────────────────────────────────────

describe('getPendingClaims', () => {
  it('returns empty array when no paliers unlocked', () => {
    const ach = makeAch();
    expect(getPendingClaims(ach)).toEqual([]);
  });

  it('returns unlocked unclaimed paliers', () => {
    const ach = makeAch({
      paliers: [
        { ...makePalier('bronze', 10), unlocked: true, unlockedAt: 1, claimed: false },
        { ...makePalier('silver', 25), unlocked: true, unlockedAt: 2, claimed: true },
        makePalier('gold', 50),
        makePalier('platinum', 100),
      ],
    });
    const pending = getPendingClaims(ach);
    expect(pending).toHaveLength(1);
    expect(pending[0].tier).toBe('bronze');
  });

  it('returns all pending paliers when multiple are unlocked and unclaimed', () => {
    const ach = makeAch({
      paliers: [
        { ...makePalier('bronze', 10), unlocked: true, unlockedAt: 1, claimed: false },
        { ...makePalier('silver', 25), unlocked: true, unlockedAt: 2, claimed: false },
        makePalier('gold', 50),
        makePalier('platinum', 100),
      ],
    });
    const pending = getPendingClaims(ach);
    expect(pending).toHaveLength(2);
  });

  it('returns empty when all unlocked paliers are claimed', () => {
    const ach = makeAch({
      paliers: [
        { ...makePalier('bronze', 10), unlocked: true, unlockedAt: 1, claimed: true },
        { ...makePalier('silver', 25), unlocked: true, unlockedAt: 2, claimed: true },
        makePalier('gold', 50),
        makePalier('platinum', 100),
      ],
    });
    expect(getPendingClaims(ach)).toEqual([]);
  });
});

// ── setAchievementCurrent ──────────────────────────────────────────────

describe('setAchievementCurrent', () => {
  it('returns same reference when current unchanged', () => {
    const ach = makeAch({
      objective: { id: 'obj1', type: 'pokedex_count', params: {}, current: 42, target: 100 },
    });
    const result = setAchievementCurrent(ach, 42);
    expect(result).toBe(ach);
  });

  it('updates objective.current', () => {
    const ach = makeAch({
      objective: { id: 'obj1', type: 'pokedex_count', params: {}, current: 0, target: 100 },
    });
    const result = setAchievementCurrent(ach, 30);
    expect(result.objective.current).toBe(30);
  });

  it('clamps current to target', () => {
    const ach = makeAch({
      objective: { id: 'obj1', type: 'pokedex_count', params: {}, current: 0, target: 100 },
    });
    const result = setAchievementCurrent(ach, 150);
    expect(result.objective.current).toBe(100);
  });

  it('unlocks paliers when threshold crossed', () => {
    const ach = makeAch({
      objective: { id: 'obj1', type: 'pokedex_count', params: {}, current: 0, target: 100 },
    });
    const now = 12345;
    const result = setAchievementCurrent(ach, 10, now);
    expect(result.paliers[0].unlocked).toBe(true);
    expect(result.paliers[0].unlockedAt).toBe(now);
    expect(result.currentTier).toBe('bronze');
  });

  it('unlocks multiple paliers at once when value jumps', () => {
    const ach = makeAch({
      objective: { id: 'obj1', type: 'pokedex_count', params: {}, current: 0, target: 100 },
    });
    const result = setAchievementCurrent(ach, 50);
    expect(result.paliers[0].unlocked).toBe(true); // bronze 10
    expect(result.paliers[1].unlocked).toBe(true); // silver 25
    expect(result.paliers[2].unlocked).toBe(true); // gold 50
    expect(result.paliers[3].unlocked).toBe(false); // platinum 100
    expect(result.currentTier).toBe('gold');
  });

  it('does not touch already-unlocked paliers', () => {
    const ach = makeAch({
      objective: { id: 'obj1', type: 'pokedex_count', params: {}, current: 10, target: 100 },
      paliers: [
        { ...makePalier('bronze', 10), unlocked: true, unlockedAt: 99, claimed: true },
        makePalier('silver', 25),
        makePalier('gold', 50),
        makePalier('platinum', 100),
      ],
      currentTier: 'bronze',
    });
    const result = setAchievementCurrent(ach, 26);
    expect(result.paliers[0].unlockedAt).toBe(99);
    expect(result.paliers[0].claimed).toBe(true);
    expect(result.paliers[1].unlocked).toBe(true);
  });

  it('works for happiness_threshold objective', () => {
    const ach = makeAch({
      objective: { id: 'obj1', type: 'happiness_threshold', params: {}, current: 0, target: 1 },
      paliers: [makePalier('bronze', 1)],
    });
    const result = setAchievementCurrent(ach, 1);
    expect(result.paliers[0].unlocked).toBe(true);
    expect(result.currentTier).toBe('bronze');
  });
});
