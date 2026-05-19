'use client';

import {
  createContext, useContext, useState, useEffect, useRef, useMemo, useCallback, ReactNode,
} from 'react';
import { eventBus } from '@/lib/eventBus';
import { useGame } from '@/lib/game-context';
import { TECH_NODES } from '@/lib/data';
import {
  evaluateObjective, isQuestComplete,
  claimQuest as engineClaimQuest,
  pickDailyQuests, pickWeeklyQuests,
  shouldResetDaily, shouldResetWeekly,
  type PlayerState,
} from './questEngine';
import { DAILY_QUEST_POOL } from './data/dailyQuests';
import { WEEKLY_QUEST_POOL } from './data/weeklyQuests';
import { MAIN_QUESTS } from './data/mainQuests';
import type { Quest, Reward, GameEvent } from './types';

// ── Seeds ────────────────────────────────────────────────────────────

function dailySeed(ts = Date.now()): number {
  return Math.floor(ts / 86_400_000);
}
function weeklySeed(ts = Date.now()): number {
  return Math.floor(ts / (7 * 86_400_000));
}

// ── Apply event to a quest list ───────────────────────────────────────

function applyEventToList(quests: Quest[], event: GameEvent): Quest[] {
  return quests.map(q => {
    if (q.status !== 'active') return q;
    const newObjs = q.objectives.map(o => evaluateObjective(o, event));
    if (newObjs.every((o, i) => o === q.objectives[i])) return q;
    const updated = { ...q, objectives: newObjs };
    return isQuestComplete(updated) ? { ...updated, status: 'completed' as const } : updated;
  });
}

// ── Update state-based objectives in a quest list ─────────────────────

function applyPokedexCount(quests: Quest[], count: number): Quest[] {
  const next = quests.map(q => {
    if (q.status !== 'active') return q;
    const newObjs = q.objectives.map(o =>
      o.type === 'pokedex_count' ? { ...o, current: Math.min(o.target, count) } : o
    );
    if (newObjs.every((o, i) => o === q.objectives[i])) return q;
    const updated = { ...q, objectives: newObjs };
    return isQuestComplete(updated) ? { ...updated, status: 'completed' as const } : updated;
  });
  return next.every((q, i) => q === quests[i]) ? quests : next;
}

// ── Update happiness-based objectives in a quest list ─────────────────

function applyHappiness(quests: Quest[], val: number): Quest[] {
  const next = quests.map(q => {
    if (q.status !== 'active') return q;
    const newObjs = q.objectives.map(o =>
      o.type === 'happiness_threshold' ? { ...o, current: Math.min(o.target, val) } : o
    );
    if (newObjs.every((o, i) => o === q.objectives[i])) return q;
    const updated = { ...q, objectives: newObjs };
    return isQuestComplete(updated) ? { ...updated, status: 'completed' as const } : updated;
  });
  return next.every((q, i) => q === quests[i]) ? quests : next;
}

// ── Update player-level objectives in a quest list ────────────────────

function applyPlayerLevel(quests: Quest[], level: number): Quest[] {
  const next = quests.map(q => {
    if (q.status !== 'active') return q;
    const newObjs = q.objectives.map(o => {
      if (o.type !== 'player_level') return o;
      if (level < ((o.params as { level?: number }).level ?? 0)) return o;
      return o.current >= o.target ? o : { ...o, current: Math.min(o.target, 1) };
    });
    if (newObjs.every((o, i) => o === q.objectives[i])) return q;
    const updated = { ...q, objectives: newObjs };
    return isQuestComplete(updated) ? { ...updated, status: 'completed' as const } : updated;
  });
  return next.every((q, i) => q === quests[i]) ? quests : next;
}

// ── Persistence ───────────────────────────────────────────────────────

const LS_KEY = 'pk:quests.v1';

type SavedState = {
  daily: Quest[];
  weekly: Quest[];
  main: Quest[];
  lastDailyReset: number;
  lastWeeklyReset: number;
};

function loadSaved(): SavedState | null {
  if (typeof window === 'undefined') return null;
  try {
    const v = localStorage.getItem(LS_KEY);
    return v ? (JSON.parse(v) as SavedState) : null;
  } catch { return null; }
}

// ── Context ───────────────────────────────────────────────────────────

type QuestContextType = {
  dailyQuests: Quest[];
  weeklyQuests: Quest[];
  mainQuests: Quest[];
  claimQuest: (id: string) => Reward;
};

const QuestCtx = createContext<QuestContextType | null>(null);

export function useQuests() {
  const ctx = useContext(QuestCtx);
  if (!ctx) throw new Error('useQuests must be used within QuestProvider');
  return ctx;
}

// ── Provider ──────────────────────────────────────────────────────────

export function QuestProvider({ children }: { children: ReactNode }) {
  const { trainer, getTechState, getCapturedSpecies, elevage } = useGame();

  // ── Initial state ───────────────────────────────────────────────
  const [dailyQuests, setDailyQuests] = useState<Quest[]>([]);
  const [weeklyQuests, setWeeklyQuests] = useState<Quest[]>([]);
  const [mainQuests, setMainQuests] = useState<Quest[]>([]);
  const [lastDailyReset, setLastDailyReset]   = useState(0);
  const [lastWeeklyReset, setLastWeeklyReset] = useState(0);

  const initialized = useRef(false);

  // ── Refs for synchronous reads ──────────────────────────────────
  const dailyRef  = useRef(dailyQuests);
  const weeklyRef = useRef(weeklyQuests);
  const mainRef   = useRef(mainQuests);
  useEffect(() => { dailyRef.current  = dailyQuests;  }, [dailyQuests]);
  useEffect(() => { weeklyRef.current = weeklyQuests; }, [weeklyQuests]);
  useEffect(() => { mainRef.current   = mainQuests;   }, [mainQuests]);

  // ── PlayerState (for picking daily/weekly) ───────────────────────
  const playerState = useMemo((): PlayerState => {
    const level = trainer?.level ?? 1;
    const unlockedBiomes = TECH_NODES
      .filter(n => n.unlocksbiome && getTechState(n.id) === 'on')
      .map(n => n.unlocksbiome as string);
    const completedQuestIds = mainQuests
      .filter(q => q.status === 'claimed')
      .map(q => q.id);
    return { level, unlockedBiomes, completedQuestIds };
  }, [trainer?.level, getTechState, mainQuests]);

  // ── Initialize from localStorage (once, after mount) ────────────
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const now = Date.now();
    const saved = loadSaved();

    if (saved) {
      let { daily, weekly, main, lastDailyReset: ldr, lastWeeklyReset: lwr } = saved;

      if (shouldResetDaily(now, ldr)) {
        daily = pickDailyQuests(DAILY_QUEST_POOL, playerState, dailySeed(now));
        ldr = now;
      }
      if (shouldResetWeekly(now, lwr)) {
        weekly = pickWeeklyQuests(WEEKLY_QUEST_POOL, playerState, weeklySeed(now));
        lwr = now;
      }

      setDailyQuests(daily);
      setWeeklyQuests(weekly);
      setMainQuests(main);
      setLastDailyReset(ldr);
      setLastWeeklyReset(lwr);
    } else {
      // First run — initialize everything
      const daily  = pickDailyQuests(DAILY_QUEST_POOL, playerState, dailySeed(now));
      const weekly = pickWeeklyQuests(WEEKLY_QUEST_POOL, playerState, weeklySeed(now));
      const main   = MAIN_QUESTS.map(q =>
        q.status === 'available' ? { ...q, status: 'active' as const } : q
      );

      setDailyQuests(daily);
      setWeeklyQuests(weekly);
      setMainQuests(main);
      setLastDailyReset(now);
      setLastWeeklyReset(now);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Daily/weekly reset check (runs every minute) ─────────────────
  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now();
      if (shouldResetDaily(now, lastDailyReset)) {
        setDailyQuests(pickDailyQuests(DAILY_QUEST_POOL, playerState, dailySeed(now)));
        setLastDailyReset(now);
      }
      if (shouldResetWeekly(now, lastWeeklyReset)) {
        setWeeklyQuests(pickWeeklyQuests(WEEKLY_QUEST_POOL, playerState, weeklySeed(now)));
        setLastWeeklyReset(now);
      }
    }, 60_000);
    return () => clearInterval(t);
  }, [lastDailyReset, lastWeeklyReset, playerState]);

  // ── Event bus subscription ────────────────────────────────────────
  useEffect(() => {
    const handler = (event: GameEvent) => {
      if (event.type === 'game_reset') {
        const now = Date.now();
        const daily  = pickDailyQuests(DAILY_QUEST_POOL, playerState, dailySeed(now));
        const weekly = pickWeeklyQuests(WEEKLY_QUEST_POOL, playerState, weeklySeed(now));
        const main   = MAIN_QUESTS.map(q =>
          q.status === 'available' ? { ...q, status: 'active' as const } : q
        );
        setDailyQuests(daily);
        setWeeklyQuests(weekly);
        setMainQuests(main);
        setLastDailyReset(now);
        setLastWeeklyReset(now);
        return;
      }
      setDailyQuests(prev  => applyEventToList(prev,  event));
      setWeeklyQuests(prev => applyEventToList(prev,  event));
      setMainQuests(prev   => applyEventToList(prev,  event));
    };
    return eventBus.on(handler);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Pokedex count polling ─────────────────────────────────────────
  const capturedCount = getCapturedSpecies().length;
  useEffect(() => {
    setMainQuests(prev => applyPokedexCount(prev, capturedCount));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capturedCount]);

  // ── Max happiness polling ─────────────────────────────────────────
  const maxBonheur = useMemo(
    () => (elevage.length > 0 ? Math.max(...elevage.map(e => e.bonheur)) : 0),
    [elevage]
  );
  useEffect(() => {
    const val = Math.round(maxBonheur * 100);
    setDailyQuests(prev  => applyHappiness(prev,  val));
    setWeeklyQuests(prev => applyHappiness(prev,  val));
    setMainQuests(prev   => applyHappiness(prev,  val));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxBonheur]);

  // ── Player level polling ──────────────────────────────────────────
  const trainerLevel = trainer?.level ?? 1;
  useEffect(() => {
    setMainQuests(prev => applyPlayerLevel(prev, trainerLevel));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainerLevel]);

  // ── Debounced save ────────────────────────────────────────────────
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!initialized.current) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const state: SavedState = {
        daily: dailyRef.current,
        weekly: weeklyRef.current,
        main: mainRef.current,
        lastDailyReset,
        lastWeeklyReset,
      };
      localStorage.setItem(LS_KEY, JSON.stringify(state));
    }, 3000);
    return () => clearTimeout(saveTimer.current);
  }, [dailyQuests, weeklyQuests, mainQuests, lastDailyReset, lastWeeklyReset]);

  // ── claimQuest ────────────────────────────────────────────────────
  const claimQuest = useCallback((id: string): Reward => {
    const tryList = (
      list: Quest[],
      setter: React.Dispatch<React.SetStateAction<Quest[]>>,
      isMain: boolean
    ): Reward | null => {
      const idx = list.findIndex(q => q.id === id);
      if (idx === -1) return null;
      const { newQuest, granted } = engineClaimQuest(list[idx]);
      if (newQuest === list[idx]) return null;
      setter(prev => {
        const freshIdx = prev.findIndex(q => q.id === id);
        if (freshIdx === -1) return prev;
        const next = prev.map((q, i) => i === freshIdx ? newQuest : q);
        if (!isMain) return next;
        return next.map(q =>
          q.status === 'locked' && q.unlock?.requiredQuestId === id
            ? { ...q, status: 'active' as const }
            : q
        );
      });
      return granted;
    };

    return (
      tryList(dailyRef.current,  setDailyQuests,  false) ??
      tryList(weeklyRef.current, setWeeklyQuests, false) ??
      tryList(mainRef.current,   setMainQuests,   true)  ??
      {}
    );
  }, []);

  const value = useMemo(() => ({
    dailyQuests, weeklyQuests, mainQuests, claimQuest,
  }), [dailyQuests, weeklyQuests, mainQuests, claimQuest]);

  return <QuestCtx.Provider value={value}>{children}</QuestCtx.Provider>;
}
