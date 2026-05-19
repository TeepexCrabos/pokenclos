'use client';

import {
  createContext, useContext, useState, useEffect, useRef, useMemo, useCallback, ReactNode,
} from 'react';
import { eventBus } from '@/lib/eventBus';
import { useGame } from '@/lib/game-context';
import {
  evaluateAchievement, claimTier as engineClaimTier,
  getPendingClaims, setAchievementCurrent,
} from './achievementEngine';
import { ACHIEVEMENTS } from './data/achievements';
import type { Achievement, AchievementTier, AchievementPalier, Reward, GameEvent } from '@/lib/quests/types';

// ── Persistence ───────────────────────────────────────────────────────

const LS_KEY = 'pk:achievements.v1';

function loadSaved(): Achievement[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const v = localStorage.getItem(LS_KEY);
    return v ? (JSON.parse(v) as Achievement[]) : null;
  } catch { return null; }
}

function mergeSaved(base: Achievement[], saved: Achievement[]): Achievement[] {
  return base.map(def => {
    const s = saved.find(a => a.id === def.id);
    return s ? { ...def, objective: s.objective, paliers: s.paliers, currentTier: s.currentTier } : def;
  });
}

// ── Context ───────────────────────────────────────────────────────────

type AchievementContextType = {
  achievements: Achievement[];
  claimTier: (id: string, tier: AchievementTier) => Reward;
  pendingClaims: { achId: string; palier: AchievementPalier }[];
};

const AchievementCtx = createContext<AchievementContextType | null>(null);

export function useAchievements() {
  const ctx = useContext(AchievementCtx);
  if (!ctx) throw new Error('useAchievements must be used within AchievementProvider');
  return ctx;
}

// ── Provider ──────────────────────────────────────────────────────────

export function AchievementProvider({ children }: { children: ReactNode }) {
  const { getCapturedSpecies, elevage, trainer } = useGame();

  const [achievements, setAchievements] = useState<Achievement[]>(() => {
    const saved = loadSaved();
    return saved ? mergeSaved(ACHIEVEMENTS, saved) : ACHIEVEMENTS;
  });

  const achRef = useRef(achievements);
  useEffect(() => { achRef.current = achievements; }, [achievements]);

  // ── Event bus subscription ────────────────────────────────────────
  useEffect(() => {
    const handler = (event: GameEvent) => {
      if (event.type === 'game_reset') {
        setAchievements(ACHIEVEMENTS);
        return;
      }
      const now = Date.now();
      setAchievements(prev => {
        const next = prev.map(a => evaluateAchievement(a, event, now));
        return next.every((a, i) => a === prev[i]) ? prev : next;
      });
    };
    return eventBus.on(handler);
  }, []);

  // ── Pokedex count polling ─────────────────────────────────────────
  const capturedCount = getCapturedSpecies().length;
  useEffect(() => {
    setAchievements(prev => {
      const next = prev.map(a =>
        a.objective.type === 'pokedex_count'
          ? setAchievementCurrent(a, capturedCount)
          : a
      );
      return next.every((a, i) => a === prev[i]) ? prev : next;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capturedCount]);

  // ── Player level polling ──────────────────────────────────────────
  const trainerLevel = trainer?.level ?? 1;
  useEffect(() => {
    setAchievements(prev => {
      const next = prev.map(a =>
        a.objective.type === 'player_level'
          ? setAchievementCurrent(a, trainerLevel)
          : a
      );
      return next.every((a, i) => a === prev[i]) ? prev : next;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainerLevel]);

  // ── Max happiness polling ─────────────────────────────────────────
  const maxBonheur = useMemo(
    () => (elevage.length > 0 ? Math.max(...elevage.map(e => e.bonheur)) : 0),
    [elevage]
  );
  useEffect(() => {
    setAchievements(prev => {
      const next = prev.map(a =>
        a.objective.type === 'happiness_threshold'
          ? setAchievementCurrent(a, Math.round(maxBonheur * 100))
          : a
      );
      return next.every((a, i) => a === prev[i]) ? prev : next;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxBonheur]);

  // ── Debounced save ────────────────────────────────────────────────
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      localStorage.setItem(LS_KEY, JSON.stringify(achRef.current));
    }, 3000);
    return () => clearTimeout(saveTimer.current);
  }, [achievements]);

  // ── claimTier ─────────────────────────────────────────────────────
  const claimTier = useCallback((id: string, tier: AchievementTier): Reward => {
    const ach = achRef.current.find(a => a.id === id);
    if (!ach) return {};
    const { newAch, granted } = engineClaimTier(ach, tier);
    if (newAch === ach) return {};
    setAchievements(prev => prev.map(a => a.id === id ? newAch : a));
    return granted;
  }, []);

  const pendingClaims = useMemo(
    () => achievements.flatMap(a =>
      getPendingClaims(a).map(p => ({ achId: a.id, palier: p }))
    ),
    [achievements]
  );

  const value = useMemo(() => ({
    achievements, claimTier, pendingClaims,
  }), [achievements, claimTier, pendingClaims]);

  return <AchievementCtx.Provider value={value}>{children}</AchievementCtx.Provider>;
}
