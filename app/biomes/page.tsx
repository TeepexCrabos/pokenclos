'use client';

import Link from 'next/link';
import { Shell } from '@/components/shell';
import { PokeSprite, TypeChip, Gauge } from '@/components/ui';
import { BIOMES, TECH_NODES, biomeBg } from '@/lib/data';
import { useGame } from '@/lib/game-context';
import { useAuthGuard } from '@/hooks/useAuthGuard';

export default function BiomesPage() {
  useAuthGuard();
  const { dexFound, activeBait, inventory, trainer, gameHour, biomeTrust, getCapturedSpecies, getTechState } = useGame();
  const totalCaptured = getCapturedSpecies().length;
  const activeBaitResource = activeBait ? inventory.resources.find(r => r.id === activeBait.id) : null;
  const isNight = gameHour >= 20 || gameHour < 6;

  return (
    <Shell>
      <div style={{ padding: '30px 36px', maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <div className="label">Carte du monde</div>
            <h1 className="display" style={{ fontSize: 32, margin: '4px 0 2px' }}>Choisir un biome</h1>
            <div style={{ color: 'var(--ink2)' }}>
              {String(gameHour).padStart(2,'0')}h00 · {isNight ? 'Nuit' : 'Jour'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {activeBaitResource && activeBait && activeBait.expiresAt > Date.now() && (
              <span className="pill" style={{ background: 'var(--amber)', color: '#fff' }}>
                {activeBaitResource.icon} {activeBaitResource.label} actif
              </span>
            )}
            <span className="pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <PokeSprite id={25} size={18} />
              {totalCaptured} / 151 capturés
            </span>
          </div>
        </div>

        <div className="grid-3col" style={{ gap: 18 }}>
          {BIOMES.map((b, idx) => {
            const techNode = TECH_NODES.find(n => n.unlocksbiome === b.id);
          const isLocked = techNode
            ? getTechState(techNode.id) !== 'on'
            : (trainer?.level ?? 1) < b.unlockLevel;
            const trust = biomeTrust[b.id] ?? 100;
            const trustClass = trust < 40 ? 'crit' : trust < 65 ? 'warn' : 'ok';
            const seen = dexFound[b.id] ?? [];
            const captured = getCapturedSpecies();
            const weather = b.weathers[0] ?? 'sunny';

            const inner = (
              <>
                <div style={{
                  height: 96, position: 'relative', overflow: 'hidden',
                  background: `linear-gradient(135deg, ${biomeBg(b.id)} 0%, ${biomeBg(b.id, true)} 100%)`,
                }}>
                  <div className="grid-bg" style={{ position: 'absolute', inset: 0, opacity: 0.16 }} />
                  <div style={{
                    position: 'absolute', top: 10, left: 12,
                    display: 'flex', alignItems: 'center', gap: 8,
                    color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,.25)',
                  }}>
                    <span className="tab-num" style={{ fontSize: 13, fontWeight: 600 }}>
                      {String(b.optimalHour[0]).padStart(2,'0')}h–{String(b.optimalHour[1]).padStart(2,'0')}h
                    </span>
                    <span style={{ opacity: 0.7 }}>·</span>
                    <span style={{ fontSize: 13 }}>{weather}</span>
                  </div>
                  {isLocked && (
                    <div style={{ position: 'absolute', right: 12, top: 10 }} className="pill solid">
                      🔒 {techNode ? `Tech ${techNode.id}` : `Niv. ${b.unlockLevel}`}
                    </div>
                  )}
                  <div style={{
                    position: 'absolute', bottom: 8, right: 12,
                    display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end',
                  }}>
                    {b.types.slice(0, 3).map(t => <TypeChip key={t} t={t} />)}
                  </div>
                </div>

                <div style={{ padding: '14px 16px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <div className="display" style={{ fontSize: 18 }}>{b.label}</div>
                    {!isLocked && (
                      <span className="tab-num" style={{ fontSize: 12, color: 'var(--ink3)' }}>
                        {b.dex.filter(id => captured.includes(id)).length}/{b.dex.length} capturés
                      </span>
                    )}
                  </div>

                  {!isLocked && (
                    <div style={{ marginTop: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span className="label">Confiance</span>
                        <span className="tab-num" suppressHydrationWarning style={{ fontSize: 12, color: 'var(--ink2)' }}>{Math.round(trust)}%</span>
                      </div>
                      <div suppressHydrationWarning><Gauge value={trust / 100} kind={trustClass} /></div>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 5, marginTop: 12, alignItems: 'center', minHeight: 36, flexWrap: 'nowrap', overflow: 'hidden' }}>
                    {b.dex.slice(0, 6).map(id => {
                      const isCaptured = captured.includes(id);
                      return (
                        <div key={id} style={{
                          width: 34, height: 34, flexShrink: 0, borderRadius: 7, background: 'var(--bg)',
                          border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                          overflow: 'hidden',
                        }}>
                          <PokeSprite id={id} size={30} silhouette={!isCaptured} />
                        </div>
                      );
                    })}
                    {b.dex.length > 6 && (
                      <span className="pill" style={{ fontSize: 11, flexShrink: 0 }}>+{b.dex.length - 6}</span>
                    )}
                  </div>
                </div>
              </>
            );

            const staggerDelay = `${idx * 0.06}s`;

            if (isLocked) {
              return (
                <div key={b.id} className="card fadein" style={{
                  opacity: 0.55, overflow: 'hidden', cursor: 'not-allowed',
                  border: '1px solid var(--line)', animationDelay: staggerDelay,
                }}>
                  {inner}
                </div>
              );
            }

            return (
              <Link key={b.id} href={`/biomes/${b.id}`} className="card card-hover fadein" style={{
                display: 'block', overflow: 'hidden', textDecoration: 'none',
                border: '1px solid var(--line)', transition: 'border-color .15s, transform .14s, box-shadow .14s',
                animationDelay: staggerDelay,
              }}>
                {inner}
              </Link>
            );
          })}
        </div>
      </div>
    </Shell>
  );
}
