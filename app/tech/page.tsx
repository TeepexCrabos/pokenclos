'use client';

import { useState } from 'react';
import { Shell } from '@/components/shell';
import { TECH_NODES, TECH_EDGES, BRANCH_COLOR, BRANCH_LABEL } from '@/lib/data';
import { useGame } from '@/lib/game-context';
import { useAuthGuard } from '@/hooks/useAuthGuard';
import { playTechUnlock } from '@/lib/audio';

export default function TechPage() {
  useAuthGuard();
  const { getTechState, unlockTech, techPoints, techPointsSources } = useGame();
  const [hover, setHover] = useState<string | null>(null);

  const defaultNode = TECH_NODES.find(n => n.requires.length === 0) ?? TECH_NODES[0];
  const sel = TECH_NODES.find(n => n.id === hover) ?? defaultNode;
  const selState = getTechState(sel.id);

  return (
    <Shell>
      <div style={{ padding: '24px 36px', maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <div className="label">Recherche</div>
            <h1 className="display" style={{ fontSize: 32, margin: '4px 0 2px' }}>Arbre de technologies</h1>
            <div style={{ color: 'var(--ink2)' }}>Investissez vos points pour étendre votre dressage.</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span suppressHydrationWarning className="pill solid" style={{ fontSize: 15 }}>✦ {techPoints} point{techPoints !== 1 ? 's' : ''} disponible{techPoints !== 1 ? 's' : ''}</span>
            <div suppressHydrationWarning style={{ fontSize: 11, color: 'var(--ink3)', marginTop: 4, lineHeight: 1.6 }}>
              <span>Niv. {techPointsSources.fromLevels} pts</span>
              {techPointsSources.fromBiomesCompleted > 0 && <span> · Biomes +{techPointsSources.fromBiomesCompleted}</span>}
              {techPointsSources.fromPokedexMilestones > 0 && <span> · Pokédex +{techPointsSources.fromPokedexMilestones}</span>}
              {techPointsSources.fromLegendaries > 0 && <span> · Légendaires +{techPointsSources.fromLegendaries}</span>}
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 16 }}>
          {/* Graphe */}
          <div className="card" style={{
            padding: 0, overflow: 'hidden', position: 'relative',
            height: 'calc(100vh - 200px)', minHeight: 520,
          }}>
            <div className="grid-bg" style={{ position: 'absolute', inset: 0, opacity: 0.6 }} />

            {/* Labels branches */}
            <div style={{ position: 'absolute', top: 14, left: 18, color: BRANCH_COLOR.exploration, fontSize: 12, fontWeight: 600 }}>
              {BRANCH_LABEL.exploration}
            </div>
            <div style={{ position: 'absolute', top: 14, right: 18, color: BRANCH_COLOR.elevage, fontSize: 12, fontWeight: 600 }}>
              {BRANCH_LABEL.elevage}
            </div>
            <div style={{ position: 'absolute', bottom: 14, left: 18, color: BRANCH_COLOR.capture, fontSize: 12, fontWeight: 600 }}>
              {BRANCH_LABEL.capture}
            </div>
            <div style={{ position: 'absolute', bottom: 14, right: 18, color: BRANCH_COLOR.craft, fontSize: 12, fontWeight: 600 }}>
              {BRANCH_LABEL.craft}
            </div>

            {/* Arêtes SVG */}
            <svg viewBox="0 0 100 100"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
              {TECH_EDGES.map(([a, b], i) => {
                const A = TECH_NODES.find(n => n.id === a)!;
                const B = TECH_NODES.find(n => n.id === b)!;
                if (!A || !B) return null;
                const sA = getTechState(A.id);
                const sB = getTechState(B.id);
                const active = sA === 'on' && (sB === 'on' || sB === 'avail');
                return (
                  <line key={i} x1={A.x} y1={A.y} x2={B.x} y2={B.y}
                    stroke={active ? BRANCH_COLOR[B.branch] : 'var(--ink3)'}
                    strokeWidth={active ? 0.4 : 0.25}
                    strokeDasharray={sB === 'lock' ? '1 1' : '0'}
                    opacity={sB === 'lock' ? 0.35 : 0.8}
                    vectorEffect="non-scaling-stroke" />
                );
              })}
            </svg>

            {/* Nœuds */}
            {TECH_NODES.map(n => {
              const state = getTechState(n.id);
              const c   = BRANCH_COLOR[n.branch] ?? 'var(--ink)';
              const bg     = state === 'on' ? c : state === 'avail' ? 'var(--panel)' : 'var(--bg)';
              const border = state === 'on' ? c : state === 'avail' ? c : 'var(--line2)';
              const ink    = state === 'on' ? '#fff' : state === 'lock' ? 'var(--ink3)' : 'var(--ink)';
              return (
                <button key={n.id}
                  onMouseEnter={() => setHover(n.id)}
                  onFocus={() => setHover(n.id)}
                  onDoubleClick={() => {
                    if (state === 'avail' && techPoints >= n.cost) {
                      unlockTech(n.id);
                      playTechUnlock();
                    }
                  }}
                  className={state === 'avail' ? 'glow' : ''}
                  style={{
                    position: 'absolute', left: `${n.x}%`, top: `${n.y}%`,
                    transform: 'translate(-50%,-50%)',
                    background: bg, color: ink, border: `2px solid ${border}`,
                    borderRadius: 14, padding: '7px 10px',
                    fontFamily: 'var(--font-body)', fontSize: 11, fontWeight: 600,
                    cursor: state === 'lock' ? 'not-allowed' : 'pointer',
                    minWidth: 72, textAlign: 'center',
                    transition: 'background .2s, border-color .2s',
                  }}>
                  <div style={{ fontSize: 12 }}>{n.label}</div>
                  <div style={{ fontSize: 10, opacity: state === 'on' ? 0.85 : 0.65, marginTop: 2 }}>
                    {state === 'on'
                      ? '✓ acquis'
                      : state === 'avail'
                      ? `✦ ${n.cost} pt${n.cost > 1 ? 's' : ''}`
                      : `🔒 ${n.cost} pt${n.cost > 1 ? 's' : ''}`}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Détail */}
          <aside className="card" style={{ padding: 16, height: 'fit-content' }}>
            <div className="label">Détail</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              <span className="pill" style={{
                background: `${BRANCH_COLOR[sel.branch] ?? 'var(--ink)'}22`,
                color: BRANCH_COLOR[sel.branch] ?? 'var(--ink)',
              }}>
                {BRANCH_LABEL[sel.branch] ?? sel.branch}
              </span>
              {selState === 'on'    && <span className="pill solid">✓ acquis</span>}
              {selState === 'avail' && <span className="pill" style={{ background: 'var(--accent)', color: '#fff' }}>disponible</span>}
              {selState === 'lock'  && <span className="pill">🔒 verrouillé</span>}
            </div>

            <h3 className="display" style={{ fontSize: 22, margin: '10px 0 6px' }}>{sel.label}</h3>
            <p style={{ color: 'var(--ink2)', fontSize: 14, margin: '0 0 14px', lineHeight: 1.5 }}>{sel.description}</p>

            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)' }}>
              <span style={{ fontSize: 13, color: 'var(--ink3)' }}>Coût</span>
              <span className="tab-num" style={{ fontSize: 14, fontWeight: 600 }}>
                ✦ {sel.cost} point{sel.cost > 1 ? 's' : ''}
              </span>
            </div>

            {sel.requires.length > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--line)', flexWrap: 'wrap', gap: 4 }}>
                <span style={{ fontSize: 13, color: 'var(--ink3)' }}>Requis</span>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  {sel.requires.map(req => {
                    const reqNode = TECH_NODES.find(n => n.id === req);
                    return (
                      <span key={req} className="pill" style={{ fontSize: 11 }}>
                        {reqNode?.label ?? req}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              className="btn primary"
              disabled={selState !== 'avail' || techPoints < sel.cost}
              onClick={() => unlockTech(sel.id)}
              style={{ width: '100%', marginTop: 14, padding: 11 }}>
              {selState === 'on'
                ? 'Déjà acquis'
                : selState === 'lock'
                ? 'Verrouillé'
                : techPoints < sel.cost
                ? `Manque ${sel.cost - techPoints} pt${sel.cost - techPoints > 1 ? 's' : ''}`
                : 'Débloquer'}
            </button>
          </aside>
        </div>
      </div>
    </Shell>
  );
}
