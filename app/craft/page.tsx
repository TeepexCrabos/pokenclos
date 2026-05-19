'use client';

import { useRef, useState } from 'react';
import type { Resource } from '@/lib/data';
import { Shell } from '@/components/shell';
import { BallIcon } from '@/components/ui';
import { RECIPES, getEffectiveIngredients, getEffectiveOutput } from '@/lib/data';
import { useGame } from '@/lib/game-context';
import { useAuthGuard } from '@/hooks/useAuthGuard';
import { playCraft } from '@/lib/audio';

const CATS = [
  { id: 'all',     label: 'Tout' },
  { id: 'bait',    label: 'Appâts' },
  { id: 'ball',    label: 'Pokéballs' },
  { id: 'elevage', label: 'Élevage' },
  { id: 'utility', label: 'Utilitaires' },
];

export default function CraftPage() {
  const trainer = useAuthGuard();
  const { inventory, craft, getTechState } = useGame();
  const [cat, setCat] = useState('all');
  const [flash, setFlash] = useState<string | null>(null);
  const [hoveredRes, setHoveredRes] = useState<Resource | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const filt = cat === 'all' ? RECIPES : RECIPES.filter(r => r.category === cat);

  function getStock(outputId: string, isBall: boolean): number {
    if (isBall) return inventory.balls.find(b => b.id === outputId)?.count ?? 0;
    return inventory.resources.find(r => r.id === outputId)?.qty ?? 0;
  }

  function triggerFlash(id: string) {
    if (flashTimer.current) clearTimeout(flashTimer.current);
    setFlash(id);
    flashTimer.current = setTimeout(() => setFlash(null), 1200);
  }

  return (
    <Shell>
      <div className="page-in" style={{ padding: '30px 36px', maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ marginBottom: 18 }}>
          <div className="label">Atelier</div>
          <h1 className="display" style={{ fontSize: 32, margin: '4px 0 2px' }}>Craft</h1>
          <div style={{ color: 'var(--ink2)' }}>Transformez vos ressources en outils.</div>
        </div>

        {/* Inventaire */}
        <div className="card" style={{ padding: 14, marginBottom: 16 }}>
          <div className="label" style={{ marginBottom: 10 }}>Inventaire</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {inventory.resources.filter(r => r.qty > 0 && r.category !== 'bait').map(r => (
              <div key={r.id}
                onMouseEnter={() => setHoveredRes(r)}
                onMouseLeave={() => setHoveredRes(null)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 7,
                  padding: '7px 11px', background: hoveredRes?.id === r.id ? 'var(--line)' : 'var(--bg)',
                  border: `1px solid ${hoveredRes?.id === r.id ? 'var(--line2)' : 'var(--line)'}`,
                  borderRadius: 10, cursor: 'default', transition: 'background .15s',
                }}>
                <span style={{ fontSize: 14 }}>{r.icon}</span>
                <span style={{ fontSize: 13 }}>{r.label}</span>
                <span className="tab-num" style={{ fontSize: 13, fontWeight: 600 }}>×{r.qty}</span>
              </div>
            ))}
            {inventory.balls.map(b => (
              <div key={'b' + b.id} style={{
                display: 'flex', alignItems: 'center', gap: 7,
                padding: '7px 11px', background: 'var(--bg)',
                border: '1px solid var(--line)', borderRadius: 10,
              }}>
                <BallIcon color={b.color} size={16} />
                <span style={{ fontSize: 13 }}>{b.name}</span>
                <span className="tab-num" style={{ fontSize: 13, fontWeight: 600 }}>×{b.count}</span>
              </div>
            ))}
          </div>
          {hoveredRes && (
            <div style={{
              marginTop: 10, padding: '8px 12px', borderRadius: 8,
              background: 'var(--bg)', border: '1px solid var(--line)',
              fontSize: 12, color: 'var(--ink2)', display: 'flex', gap: 8, alignItems: 'center',
            }}>
              <span style={{ fontSize: 16 }}>{hoveredRes.icon}</span>
              <div>
                <span style={{ fontWeight: 600, color: 'var(--ink)' }}>{hoveredRes.label}</span>
                <span style={{ marginLeft: 8 }}>{hoveredRes.description}</span>
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: 18 }}>
          {/* Catégories */}
          <aside>
            <div className="label" style={{ marginBottom: 8 }}>Catégorie</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {CATS.map(c => (
                <button key={c.id} onClick={() => setCat(c.id)}
                  className="btn ghost" style={{
                    justifyContent: 'flex-start', padding: '9px 12px', fontSize: 13,
                    background: cat === c.id ? 'var(--line)' : 'transparent',
                    fontWeight: cat === c.id ? 600 : 500,
                  }}>
                  {c.label}
                  <span style={{ marginLeft: 'auto', color: 'var(--ink3)', fontSize: 11 }}>
                    {c.id === 'all' ? RECIPES.length : RECIPES.filter(r => r.category === c.id).length}
                  </span>
                </button>
              ))}
            </div>
          </aside>

          {/* Recettes */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
            {filt.map(r => {
              const isBall = r.category === 'ball';
              const isLocked = r.unlockedBy ? getTechState(r.unlockedBy) !== 'on' : false;
              const cr2Active = getTechState('CR-2') === 'on';
              const cr6Active = getTechState('CR-6') === 'on';
              const effIngredients = getEffectiveIngredients(r, cr2Active);
              const effOutput = getEffectiveOutput(r, cr6Active);
              const enough = !isLocked && effIngredients.every(({ id, qty }) => {
                const inv = inventory.resources.find(x => x.id === id);
                return (inv?.qty ?? 0) >= qty;
              });
              const ballMeta = isBall ? inventory.balls.find(x => x.id === r.output.id) : null;
              const stock = getStock(r.output.id, isBall);
              const inStock = stock > 0;

              // Icône de sortie
              const outRes = !isBall ? inventory.resources.find(x => x.id === r.output.id) : null;

              return (
                <div key={r.id} className={`card${flash === r.id ? ' craft-ring' : ''}`} style={{ padding: 14, position: 'relative' }}>
                  {/* F-10 : locked OU en-stock, jamais les deux */}
                  {isLocked ? (
                    <span className="pill" style={{ position: 'absolute', top: 12, right: 12, fontSize: 10 }}>
                      🔒 {r.unlockedBy}
                    </span>
                  ) : inStock ? (
                    <span className="pill" style={{
                      position: 'absolute', top: 12, right: 12, fontSize: 10,
                      background: 'rgba(106,155,90,.16)', color: 'var(--green)',
                    }}>
                      En stock ×{stock}
                    </span>
                  ) : null}

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, opacity: isLocked ? 0.55 : 1 }}>
                    <div style={{
                      width: 52, height: 52, borderRadius: 12, background: 'var(--bg)',
                      border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0,
                    }}>
                      {isBall
                        ? <BallIcon color={ballMeta?.color ?? 'var(--red)'} size={32} />
                        : <span style={{ fontSize: 24 }}>{outRes?.icon ?? '✦'}</span>}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div className="display" style={{ fontSize: 17, marginBottom: 4, paddingRight: isLocked || inStock ? 80 : 0 }}>
                        {r.label}
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {effIngredients.map(({ id, qty }) => {
                          const inv = inventory.resources.find(x => x.id === id);
                          const has = inv?.qty ?? 0;
                          const ok = has >= qty;
                          const reduced = cr2Active && qty < (r.ingredients.find(i => i.id === id)?.qty ?? qty);
                          return (
                            <span key={id} className="pill" style={{
                              background: ok ? 'rgba(106,155,90,.16)' : 'rgba(196,90,74,.16)',
                              color: ok ? 'var(--green)' : 'var(--red)', fontWeight: 600,
                            }}>
                              {inv?.icon ?? '✦'} {inv?.label ?? id} <span className="tab-num">{has}/{qty}{reduced ? ' ✂' : ''}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, opacity: isLocked ? 0.55 : 1 }}>
                    <span className="pill" style={cr6Active && effOutput.qty > r.output.qty ? { color: 'var(--green)', fontWeight: 700 } : {}}>
                      +{effOutput.qty}{cr6Active && effOutput.qty > r.output.qty ? ' ✦' : ''}
                    </span>
                    <span className="pill" style={{ fontSize: 11, color: 'var(--ink3)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.effect}
                    </span>
                    {!isLocked && (
                      <button className="btn primary"
                        disabled={!enough}
                        onClick={() => {
                          if (craft(r)) {
                            triggerFlash(r.id);
                            playCraft();
                          }
                        }}>
                        {flash === r.id ? '✓ Crafté' : 'Crafter'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Shell>
  );
}
