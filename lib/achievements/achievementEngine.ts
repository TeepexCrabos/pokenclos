import { evaluateObjective } from '@/lib/quests/questEngine';
import type { Achievement, AchievementPalier, AchievementTier, GameEvent, Reward } from '@/lib/quests/types';

const TIER_ORDER: AchievementTier[] = ['bronze', 'silver', 'gold', 'platinum'];

export function evaluateAchievement(ach: Achievement, event: GameEvent, now = Date.now()): Achievement {
  const newObjective = evaluateObjective(ach.objective, event);
  if (newObjective === ach.objective) return ach;

  let changed = false;
  const newPaliers: AchievementPalier[] = ach.paliers.map(p => {
    if (p.unlocked) return p;
    if (newObjective.current >= p.target) {
      changed = true;
      return { ...p, unlocked: true, unlockedAt: now };
    }
    return p;
  });

  const currentTier = [...TIER_ORDER].reverse().find(t =>
    newPaliers.some(p => p.tier === t && p.unlocked)
  );

  return {
    ...ach,
    objective: newObjective,
    paliers: changed ? newPaliers : ach.paliers,
    currentTier,
  };
}

export function claimTier(ach: Achievement, tier: AchievementTier): { newAch: Achievement; granted: Reward } {
  const palier = ach.paliers.find(p => p.tier === tier);
  if (!palier || !palier.unlocked || palier.claimed) {
    return { newAch: ach, granted: {} };
  }
  return {
    newAch: {
      ...ach,
      paliers: ach.paliers.map(p => p.tier === tier ? { ...p, claimed: true } : p),
    },
    granted: palier.reward,
  };
}

export function getPendingClaims(ach: Achievement): AchievementPalier[] {
  return ach.paliers.filter(p => p.unlocked && !p.claimed);
}

// Updates an achievement's current value directly (for state-based objectives
// like pokedex_count, happiness_threshold that aren't driven by events)
export function setAchievementCurrent(ach: Achievement, current: number, now = Date.now()): Achievement {
  const clamped = Math.min(ach.objective.target, current);
  if (ach.objective.current === clamped) return ach;

  const newObjective = { ...ach.objective, current: clamped };
  let changed = false;
  const newPaliers: AchievementPalier[] = ach.paliers.map(p => {
    if (p.unlocked) return p;
    if (clamped >= p.target) { changed = true; return { ...p, unlocked: true, unlockedAt: now }; }
    return p;
  });

  const currentTier = [...TIER_ORDER].reverse().find(t =>
    newPaliers.some(p => p.tier === t && p.unlocked)
  );

  return { ...ach, objective: newObjective, paliers: changed ? newPaliers : ach.paliers, currentTier };
}
