'use client';

import { useState, useMemo } from 'react';
import { Shell } from '@/components/shell';
import { useAuthGuard } from '@/hooks/useAuthGuard';
import { useQuests } from '@/lib/quests/quest-context';
import { useAchievements } from '@/lib/achievements/achievement-context';
import { useGame } from '@/lib/game-context';
import { INITIAL_RESOURCES, INITIAL_BALLS, TYPE_FR } from '@/lib/data';
import type {
  Quest, Achievement, AchievementTier, Objective, Reward, QuestStatus,
} from '@/lib/quests/types';

// ── Helpers ───────────────────────────────────────────────────────────

const TIER_ICON: Record<AchievementTier, string> = {
  bronze: '🥉', silver: '🥈', gold: '🥇', platinum: '💎',
};

const CATEGORY_LABEL: Record<string, string> = {
  capture: 'Capture', biome: 'Exploration', breeding: 'Élevage',
  economy: 'Économie', craft: 'Artisanat', meta: 'Méta', secret: 'Secret',
};

const CATEGORY_ORDER = ['capture', 'biome', 'breeding', 'economy', 'craft', 'meta', 'secret'];

const BIOME_FR: Record<string, string> = {
  forest: 'Forêt Émeraude', prairie: 'Prairie Dorée', meadow: 'Clairière Sauvage',
  swamp: 'Marécage Brumeux', cave: 'Caverne de Mica', shore: 'Plage de Sable',
  coast: 'Côte Rocheuse', mountain: 'Montagne Neigeuse', volcano: 'Versant Volcanique',
  ruins: 'Ruines Oubliées',
};

const RARITY_FR: Record<string, string> = {
  very_common: 'Très commun', common: 'Commun', uncommon: 'Peu commun',
  rare: 'Rare', very_rare: 'Très rare', legendary: 'Légendaire',
};

const WEATHER_FR: Record<string, string> = {
  sun: 'Ensoleillé', moon: 'Nocturne', rain: 'Pluvieux', mist: 'Brumeux', storm: 'Orageux',
  sunny: 'Ensoleillé', rainy: 'Pluvieux', misty: 'Brumeux',
  windy: 'Venteux', cloudy: 'Nuageux', snowy: 'Enneigé', stormy: 'Orageux',
};

function ballFR(id: string): string {
  return INITIAL_BALLS.find(b => b.id === id)?.name ?? id;
}
function resourceFR(id: string): string {
  return INITIAL_RESOURCES.find(r => r.id === id)?.label ?? id;
}

function objLabel(o: Objective): string {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = o.params as Record<string, any>;
  switch (o.type) {
    case 'capture_count':          return `Capturer des Pokémon${p.filter ? ' (filtre)' : ''}`;
    case 'capture_in_biome':       return `Capturer en ${BIOME_FR[p.biomeId ?? ''] ?? p.biomeId ?? ''}`;
    case 'capture_distinct_biomes':return 'Explorer des biomes différents';
    case 'capture_type':           return `Capturer type ${TYPE_FR[p.type ?? ''] ?? p.type ?? ''}`;
    case 'capture_distinct_types': return 'Types différents capturés';
    case 'capture_rarity':         return `Capturer ${RARITY_FR[p.rarity ?? ''] ?? p.rarity ?? ''}`;
    case 'capture_with_ball':      return p.distinct ? 'Pokéballs différentes utilisées' : `Capturer avec ${ballFR(p.ballId ?? '')}`;
    case 'hatch_eggs':             return 'Faire éclore des œufs';
    case 'breed_species':          return p.distinct ? 'Espèces distinctes élevées' : 'Faire éclore des œufs';
    case 'feed_pokemon':           return 'Nourrir des Pokémon';
    case 'water_pokemon':          return 'Abreuver des Pokémon';
    case 'harvest_resource':       return p.resourceId ? `Récolter ${resourceFR(p.resourceId)}` : 'Récolter des ressources';
    case 'craft_item':             return p.distinct ? 'Recettes différentes craftées' : `Crafter ${p.category ?? 'des objets'}`;
    case 'weather_capture':        return `Capturer par temps ${WEATHER_FR[p.weather ?? ''] ?? p.weather ?? ''}`;
    case 'time_window_capture':    return `Capturer entre ${p.startHour}h–${p.endHour}h`;
    case 'player_level':           return `Atteindre le niveau ${p.level}`;
    case 'biome_unlocked':         return 'Débloquer un biome';
    case 'pokedex_count':          return 'Espèces dans le Pokédex';
    case 'happiness_threshold':    return 'Bonheur max dans l\'enclos';
    case 'own_evolution_line':     return 'Posséder une famille complète';
    case 'login_streak':           return 'Connexions consécutives';
    default:                       return 'Objectif';
  }
}

function rewardText(r: Reward): string {
  const parts: string[] = [];
  if (r.xp) parts.push(`${r.xp} XP`);
  if (r.items) {
    Object.entries(r.items).forEach(([id, qty]) => {
      const res = INITIAL_RESOURCES.find(x => x.id === id);
      parts.push(`${qty}× ${res?.icon ?? ''} ${res?.label ?? id}`);
    });
  }
  if (r.balls) {
    Object.entries(r.balls).forEach(([id, qty]) => {
      const ball = INITIAL_BALLS.find(b => b.id === id);
      parts.push(`${qty}× ${ball?.name ?? id}`);
    });
  }
  return parts.join('  ·  ') || '—';
}

const STATUS_STYLE: Record<QuestStatus, { label: string; color: string; bg: string }> = {
  active:    { label: 'En cours',    color: 'var(--blue)',   bg: 'rgba(90,127,176,0.12)' },
  completed: { label: 'Terminée',    color: 'var(--green)',  bg: 'rgba(106,155,90,0.15)' },
  claimed:   { label: 'Réclamée',    color: 'var(--ink3)',   bg: 'var(--bg)' },
  locked:    { label: 'Verrouillée', color: 'var(--ink3)',   bg: 'var(--bg)' },
  available: { label: 'Disponible',  color: 'var(--amber)',  bg: 'rgba(212,154,58,0.12)' },
  expired:   { label: 'Expirée',     color: 'var(--red)',    bg: 'rgba(196,90,74,0.12)' },
};

// ── Sub-components ────────────────────────────────────────────────────

function ProgressBar({ current, target }: { current: number; target: number }) {
  const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  const done = current >= target;
  return (
    <div style={{
      height: 6, borderRadius: 4, background: 'var(--line2)', overflow: 'hidden',
    }}>
      <div style={{
        height: '100%', borderRadius: 4,
        width: `${pct}%`,
        background: done ? 'var(--green)' : 'var(--accent)',
        transition: 'width 0.3s',
      }} />
    </div>
  );
}

function QuestCard({ quest, onClaim }: { quest: Quest; onClaim: (id: string) => void }) {
  const st = STATUS_STYLE[quest.status] ?? STATUS_STYLE.active;
  const isLocked    = quest.status === 'locked';
  const isCompleted = quest.status === 'completed';
  const isClaimed   = quest.status === 'claimed';

  return (
    <div className="card" style={{
      padding: 16, marginBottom: 10,
      opacity: isLocked ? 0.45 : 1,
      borderLeft: isCompleted ? '3px solid var(--green)' : isClaimed ? '3px solid var(--line2)' : '3px solid transparent',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 2 }}>{quest.title}</div>
          <div style={{ color: 'var(--ink2)', fontSize: 12 }}>{quest.description}</div>
        </div>
        <span style={{
          padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap',
          color: st.color, background: st.bg,
        }}>{st.label}</span>
      </div>

      {/* Objectives */}
      {!isLocked && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginBottom: 12 }}>
          {quest.objectives.map(o => (
            <div key={o.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                <span style={{ fontSize: 11, color: 'var(--ink2)' }}>{objLabel(o)}</span>
                <span className="tab-num" style={{ fontSize: 11 }}>{o.current} / {o.target}</span>
              </div>
              <ProgressBar current={o.current} target={o.target} />
            </div>
          ))}
        </div>
      )}

      {/* Reward */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={{ fontSize: 11, color: 'var(--ink3)', flex: 1, minWidth: 0 }}>
          🎁 {rewardText(quest.reward)}
        </div>
        {isCompleted && (
          <button className="btn accent" style={{ fontSize: 12, padding: '5px 14px', flexShrink: 0 }}
            onClick={() => onClaim(quest.id)}>
            Réclamer →
          </button>
        )}
      </div>
    </div>
  );
}

function AchievementCard({
  ach, onClaim,
}: {
  ach: Achievement;
  onClaim: (id: string, tier: AchievementTier) => void;
}) {
  const isRevealed = !ach.hidden || ach.currentTier !== undefined;
  const pct = ach.objective.target > 0
    ? Math.min(100, Math.round((ach.objective.current / ach.objective.target) * 100))
    : 0;

  return (
    <div className="card" style={{ padding: 14, marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 13 }}>
            {isRevealed ? ach.title : '???'}
            {ach.hidden && isRevealed && (
              <span style={{ marginLeft: 6, fontSize: 10, color: 'var(--ink3)' }}>✦ Secret</span>
            )}
          </div>
          <div style={{ color: 'var(--ink2)', fontSize: 11, marginTop: 2 }}>
            {isRevealed ? ach.description : 'Continuez à jouer pour découvrir ce succès.'}
          </div>
        </div>
        <span style={{
          padding: '2px 7px', borderRadius: 20, fontSize: 10, fontWeight: 600,
          color: 'var(--ink3)', background: 'var(--bg)',
          border: '1px solid var(--line)', flexShrink: 0,
        }}>{CATEGORY_LABEL[ach.category] ?? ach.category}</span>
      </div>

      {/* Progress bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
        <span style={{ fontSize: 11, color: 'var(--ink3)' }}>{objLabel(ach.objective)}</span>
        <span className="tab-num" style={{ fontSize: 11 }}>
          {ach.objective.current} / {ach.objective.target}
        </span>
      </div>
      <div style={{ marginBottom: 10 }}>
        <ProgressBar current={ach.objective.current} target={ach.objective.target} />
      </div>

      {/* Tiers */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        {ach.paliers.map(p => {
          const icon = TIER_ICON[p.tier];
          if (p.claimed) {
            return (
              <span key={p.tier} style={{
                padding: '3px 8px', borderRadius: 20, fontSize: 11,
                color: 'var(--ink3)', background: 'var(--bg)',
                border: '1px solid var(--line)', textDecoration: 'line-through',
              }}>
                {icon} {p.target} ✓
              </span>
            );
          }
          if (p.unlocked) {
            return (
              <button key={p.tier} className="btn accent" style={{ fontSize: 11, padding: '3px 10px' }}
                onClick={() => onClaim(ach.id, p.tier)}>
                {icon} Réclamer ({p.target})
              </button>
            );
          }
          return (
            <span key={p.tier} style={{
              padding: '3px 8px', borderRadius: 20, fontSize: 11,
              color: 'var(--ink3)', background: 'var(--bg)',
              border: '1px solid var(--line)',
            }}>
              {icon} {p.target}
            </span>
          );
        })}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────

type Tab = 'daily' | 'weekly' | 'main' | 'achievements';
const TABS: { id: Tab; label: string }[] = [
  { id: 'daily',        label: 'Quotidien' },
  { id: 'weekly',       label: 'Hebdo' },
  { id: 'main',         label: 'Histoire' },
  { id: 'achievements', label: 'Succès' },
];

export default function JournalPage() {
  useAuthGuard();
  const [tab, setTab] = useState<Tab>('daily');
  const { dailyQuests, weeklyQuests, mainQuests, claimQuest } = useQuests();
  const { achievements, claimTier, pendingClaims } = useAchievements();
  const { addRes, addBall, gainXP } = useGame();

  function applyReward(reward: Reward) {
    if (reward.xp) gainXP(reward.xp);
    if (reward.items) Object.entries(reward.items).forEach(([id, qty]) => addRes(id, qty as number));
    if (reward.balls) Object.entries(reward.balls).forEach(([id, qty]) => addBall(id, qty as number));
  }

  function handleClaimQuest(id: string) {
    applyReward(claimQuest(id));
  }

  function handleClaimTier(achId: string, tier: AchievementTier) {
    applyReward(claimTier(achId, tier));
  }

  // Grouped achievements
  const achByCategory = useMemo(() => {
    const map: Record<string, Achievement[]> = {};
    for (const a of achievements) {
      if (!map[a.category]) map[a.category] = [];
      map[a.category].push(a);
    }
    return map;
  }, [achievements]);

  // Tab badge counts
  const tabCounts: Record<Tab, number> = {
    daily:        dailyQuests.filter(q => q.status === 'completed').length,
    weekly:       weeklyQuests.filter(q => q.status === 'completed').length,
    main:         mainQuests.filter(q => q.status === 'completed').length,
    achievements: pendingClaims.length,
  };
  const totalPending = Object.values(tabCounts).reduce((s, n) => s + n, 0);

  return (
    <Shell>
      <div className="page-in" style={{ padding: '30px 36px', maxWidth: 1100, margin: '0 auto' }}>

        {/* Header */}
        <div style={{ marginBottom: 20 }}>
          <div className="label">Progression</div>
          <h1 className="display" style={{ fontSize: 32, margin: '4px 0 2px', display: 'flex', alignItems: 'center', gap: 10 }}>
            Journal
            {totalPending > 0 && (
              <span style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                minWidth: 22, height: 22, borderRadius: 11, padding: '0 5px',
                background: 'var(--accent)', color: '#fff', fontSize: 12, fontWeight: 700,
              }}>{totalPending}</span>
            )}
          </h1>
          <div style={{ color: 'var(--ink2)' }}>Quêtes et succès.</div>
        </div>

        {/* Sub-tabs */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 24, flexWrap: 'wrap' }}>
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`btn ${tab === t.id ? 'primary' : 'ghost'}`}
              style={{ position: 'relative', paddingRight: tabCounts[t.id] > 0 ? 26 : undefined }}
            >
              {t.label}
              {tabCounts[t.id] > 0 && (
                <span style={{
                  position: 'absolute', top: -5, right: -5,
                  minWidth: 16, height: 16, borderRadius: 8, padding: '0 3px',
                  background: 'var(--accent)', color: '#fff',
                  fontSize: 10, fontWeight: 700,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>{tabCounts[t.id]}</span>
              )}
            </button>
          ))}
        </div>

        {/* Daily quests */}
        {tab === 'daily' && (
          <div>
            {dailyQuests.map(q => (
              <QuestCard key={q.id} quest={q} onClaim={handleClaimQuest} />
            ))}
          </div>
        )}

        {/* Weekly quests */}
        {tab === 'weekly' && (
          <div>
            {weeklyQuests.map(q => (
              <QuestCard key={q.id} quest={q} onClaim={handleClaimQuest} />
            ))}
          </div>
        )}

        {/* Main quests */}
        {tab === 'main' && (
          <div>
            {mainQuests.map(q => (
              <QuestCard key={q.id} quest={q} onClaim={handleClaimQuest} />
            ))}
          </div>
        )}

        {/* Achievements */}
        {tab === 'achievements' && (
          <div>
            {CATEGORY_ORDER.map(cat => {
              const list = achByCategory[cat];
              if (!list?.length) return null;
              const catPending = list.filter(a =>
                a.paliers.some(p => p.unlocked && !p.claimed)
              ).length;
              return (
                <div key={cat} style={{ marginBottom: 28 }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    marginBottom: 12, paddingBottom: 8,
                    borderBottom: '1px solid var(--line)',
                  }}>
                    <span className="label" style={{ marginBottom: 0 }}>
                      {CATEGORY_LABEL[cat] ?? cat}
                    </span>
                    {catPending > 0 && (
                      <span style={{
                        padding: '1px 7px', borderRadius: 20, fontSize: 11,
                        background: 'rgba(201,100,66,0.12)', color: 'var(--accent)', fontWeight: 600,
                      }}>{catPending} à réclamer</span>
                    )}
                  </div>
                  {list.map(a => (
                    <AchievementCard key={a.id} ach={a} onClaim={handleClaimTier} />
                  ))}
                </div>
              );
            })}
          </div>
        )}

      </div>
    </Shell>
  );
}
