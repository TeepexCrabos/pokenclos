'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Shell } from '@/components/shell';
import { PokeSprite, TypeChip } from '@/components/ui';
import { BIOMES, POKEDEX, biomeBg, WEATHER_FR, getPokemon, fmtCountdown, pickSpawnFromBiome, LEGENDARY_IDS } from '@/lib/data';
import { useGame } from '@/lib/game-context';
import { useAuthGuard } from '@/hooks/useAuthGuard';

type Spawn = {
  id: number;
  name: string;
  types: string[];
  found: boolean;
  key: number;
  x: number;
  y: number;
};

function farEnough(x: number, y: number, placed: Array<{x: number; y: number}>): boolean {
  return placed.every(p => Math.abs(x - p.x) > 20 || Math.abs(y - p.y) > 20);
}

function seedSpawns(biomeId: string, trust: number, exclude: number[], seen: number[], count = 3): Spawn[] {
  const placed: Array<{x: number; y: number}> = [];
  const spawns: Spawn[] = [];
  let attempts = 0;
  while (spawns.length < count && attempts < count * 10) {
    attempts++;
    const sp = pickSpawnFromBiome(biomeId, trust, POKEDEX);
    if (exclude.includes(sp.id) || spawns.some(s => s.id === sp.id)) continue;
    let x: number, y: number, tries = 0;
    do {
      x = 10 + Math.random() * 75;
      y = 14 + Math.random() * 44;
      tries++;
    } while (tries < 30 && !farEnough(x, y, placed));
    placed.push({ x, y });
    spawns.push({ id: sp.id, name: sp.name, types: sp.types, found: seen.includes(sp.id), key: spawns.length, x, y });
  }
  return spawns;
}

function BiomeContent() {
  useAuthGuard();
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const justCaptured = Number(searchParams.get('captured') ?? 0);
  const justFled = Number(searchParams.get('fled') ?? 0);
  const {
    trapBait, setTrapBait, activeBait,
    dexFound, markSeen, gameHour, biomeTrust, getCapturedSpecies, inventory,
    getTechState, biomeLastBait,
  } = useGame();
  const capturedSpecies = getCapturedSpecies();
  const dexFoundRef = useRef(dexFound);
  useEffect(() => { dexFoundRef.current = dexFound; }, [dexFound]);

  const b = BIOMES.find(x => x.id === params.slug);
  const seen = dexFound[params.slug] ?? [];
  const trust = biomeTrust[b?.id ?? ''] ?? 100;

  const [spawns, setSpawns] = useState<Spawn[]>(() => {
    if (!b) return [];
    const exclude = [justCaptured, justFled].filter(Boolean);
    const spawnCount = getTechState('EX-3') === 'on' ? 4 : 3;
    return seedSpawns(b.id, trust, exclude, seen, spawnCount);
  });

  const spawnsRef = useRef<Spawn[]>([]);
  useEffect(() => { spawnsRef.current = spawns; }, [spawns]);

  const availableBaits = inventory.resources.filter(r => r.category === 'bait' && r.qty > 0);
  const activeBaitResource = activeBait ? inventory.resources.find(r => r.id === activeBait.id) : null;

  const [hoveredKey, setHoveredKey] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!activeBait) return;
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, [activeBait]);

  const biomeTrustRef = useRef(trust);
  useEffect(() => { biomeTrustRef.current = trust; }, [trust]);

  // Rotate spawns + markSeen on appearance (F-02)
  useEffect(() => {
    if (!b) return;
    const t = setInterval(() => {
      const prev = spawnsRef.current;
      const drop = Math.random() < 0.55 && prev.length > 1 ? prev.slice(1) : prev;
      let next = drop;
      const maxSpawns = getTechState('EX-3') === 'on' ? 5 : 4;
      if (drop.length < maxSpawns && Math.random() < 0.8) {
        const sp = pickSpawnFromBiome(b.id, biomeTrustRef.current, POKEDEX);
        // skip if same species already visible
        if (drop.some(s => s.id === sp.id)) { setSpawns(drop); return; }
        const currentSeen = dexFoundRef.current[b.id] ?? [];
        if (!currentSeen.includes(sp.id)) markSeen(b.id, sp.id);
        let nx: number, ny: number, t2 = 0;
        do {
          nx = 10 + Math.random() * 78;
          ny = 14 + Math.random() * 48;
          t2++;
        } while (t2 < 30 && !farEnough(nx, ny, drop));
        next = [...drop, {
          id: sp.id, name: sp.name, types: sp.types,
          found: true,
          key: Date.now() + Math.random(),
          x: nx,
          y: ny,
        }];
      }
      setSpawns(next);
    }, 2400);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b]);

  if (!b) {
    return <Shell><div style={{ padding: 40 }}>Biome introuvable.</div></Shell>;
  }

  const isNight = gameHour >= 20 || gameHour < 6;
  const weather = b.weathers[0] ?? 'sunny';

  return (
    <Shell>
      <div className="page-pad" style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
          <Link href="/biomes" className="btn ghost" style={{ whiteSpace: 'nowrap' }}>← Biomes</Link>
          <div style={{ flex: 1 }} />
          <span className="pill">{String(gameHour).padStart(2,'0')}h00</span>
          <span className="pill">{WEATHER_FR[weather] ?? weather}</span>
          <span className="pill">Confiance {Math.round(trust)}%</span>
          <span className="pill">{isNight ? '🌙 Nuit' : '☀️ Jour'}</span>
        </div>

        <div className="grid-sidebar" style={{ gap: 18 }}>
          {/* Terrain */}
          <div className="card" style={{
            padding: 0, position: 'relative', overflow: 'hidden',
            minHeight: 520, height: 'calc(100vh - 220px)',
            background: `linear-gradient(180deg, ${biomeBg(b.id)}33 0%, ${biomeBg(b.id, true)}55 100%)`,
          }}>
            <div className="grid-bg" style={{ position: 'absolute', inset: 0, opacity: 0.4 }} />

            <div style={{ position: 'absolute', top: 18, left: 22 }}>
              <div className="label" style={{ color: 'var(--ink2)' }}>Biome</div>
              <div className="display" style={{ fontSize: 26 }}>{b.label}</div>
            </div>

            {spawns.map(s => {
              const isLegendary = LEGENDARY_IDS.includes(s.id);
              const showLegendaryGlow = isLegendary && getTechState('CA-5') === 'on';
              const showName = getTechState('EX-2') === 'on';
              return (
                <Link key={s.key}
                  href={`/biomes/${b.id}/capture?target=${s.id}`}
                  style={{
                    position: 'absolute', left: `${s.x}%`, top: `${s.y}%`,
                    transform: 'translate(-50%,-50%)',
                    display: 'inline-block',
                    background: hoveredKey === s.key ? 'var(--line)' : 'transparent',
                    textDecoration: 'none',
                    padding: 6, borderRadius: 14, transition: 'background .15s', whiteSpace: 'nowrap',
                  }}
                  onMouseEnter={() => setHoveredKey(s.key)}
                  onMouseLeave={() => setHoveredKey(null)}>
                  <span className={`pokemon-appear${showLegendaryGlow ? ' legendary-glow' : ''}`} key={`sprite-${s.key}`} style={{ position: 'relative', display: 'inline-block' }}>
                    <PokeSprite id={s.id} size={92} />
                    {showName && <span className="spawn-name-label">{s.name}</span>}
                  </span>
                  {hoveredKey === s.key && (
                    <div style={{ textAlign: 'center', marginTop: -4 }}>
                      <div className="display" style={{ fontSize: 13 }}>{capturedSpecies.includes(s.id) ? s.name : '???'}</div>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginTop: 3 }}>
                        {capturedSpecies.includes(s.id)
                          ? s.types.map(t => <TypeChip key={t} t={t} />)
                          : <span className="pill" style={{ fontSize: 10, padding: '1px 7px' }}>inconnu</span>}
                      </div>
                    </div>
                  )}
                </Link>
              );
            })}
          </div>

          {/* Panneau latéral */}
          <aside style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="card" style={{ padding: 14 }}>
              <div className="label" style={{ marginBottom: 8 }}>Apparitions récentes</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {spawns.slice(0, 4).map(s => (
                  <div key={String(s.key) + 'mini'} style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '4px 0', borderBottom: '1px solid var(--line)',
                  }}>
                    <PokeSprite id={s.id} size={32} />
                    <div style={{ flex: 1, fontSize: 13 }}>{capturedSpecies.includes(s.id) ? s.name : '???'}</div>
                    <Link href={`/biomes/${b.id}/capture?target=${s.id}`} className="btn"
                      style={{ padding: '4px 10px', fontSize: 12 }}>
                      Capturer
                    </Link>
                  </div>
                ))}
              </div>
            </div>

            <div className="card" style={{ padding: 14 }}>
              <div className="label" style={{ marginBottom: 8 }}>Appât</div>
              {activeBait && activeBait.expiresAt > now ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 8, background: 'rgba(212,154,58,.12)', border: '1px solid rgba(212,154,58,.4)' }}>
                    <span style={{ fontSize: 18 }}>{activeBaitResource?.icon ?? '🎯'}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 600 }}>{activeBaitResource?.label}</div>
                      <div style={{ fontSize: 11, color: 'var(--ink3)' }}>⏱ {fmtCountdown(Math.ceil((activeBait.expiresAt - now) / 1000))}</div>
                    </div>
                  </div>
                  {activeBaitResource?.description && (
                    <div style={{ fontSize: 11, color: 'var(--ink2)', fontStyle: 'italic' }}>
                      {activeBaitResource.description}
                    </div>
                  )}
                  <button onClick={() => setTrapBait(null, b.id)} style={{
                    padding: '6px 10px', borderRadius: 8, border: '1px solid var(--line)',
                    background: 'var(--panel)', cursor: 'pointer', fontSize: 12, textAlign: 'left',
                  }}>∅ Désactiver</button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 11, color: 'var(--ink3)', marginBottom: 2 }}>Activer un appât (30 min) :</div>
                  {getTechState('EX-6') === 'on' && biomeLastBait[b.id] && (() => {
                    const lastId = biomeLastBait[b.id];
                    const lastRes = availableBaits.find(r => r.id === lastId);
                    if (!lastRes) return null;
                    return (
                      <button key={`ex6-${lastId}`} onClick={() => setTrapBait(lastId, b.id)} style={{
                        padding: '7px 10px', borderRadius: 8, border: '1px solid rgba(212,154,58,.5)',
                        background: 'rgba(212,154,58,.1)', cursor: 'pointer', fontSize: 12, textAlign: 'left',
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>↩ {lastRes.icon} {lastRes.label} <span style={{ fontSize: 10, color: 'var(--amber)' }}>Réactiver</span></span>
                          <span style={{ color: 'var(--ink3)', fontSize: 11 }}>×{lastRes.qty}</span>
                        </div>
                      </button>
                    );
                  })()}
                  {availableBaits.map(r => (
                    <button key={r.id} onClick={() => setTrapBait(r.id, b.id)} style={{
                      padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)',
                      background: 'var(--panel)', cursor: 'pointer',
                      fontSize: 12, textAlign: 'left',
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>{r.icon} {r.label}</span>
                        <span style={{ color: 'var(--ink3)', fontSize: 11 }}>×{r.qty}</span>
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--ink3)', marginTop: 2 }}>{r.description}</div>
                    </button>
                  ))}
                  {availableBaits.length === 0 && (
                    <div style={{ fontSize: 12, color: 'var(--ink3)' }}>Craftez des appâts dans l&apos;atelier.</div>
                  )}
                </div>
              )}
            </div>

            <div className="card" style={{ padding: 14 }}>
              <div className="label" style={{ marginBottom: 8 }}>Types du biome</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {b.types.map(t => <TypeChip key={t} t={t} />)}
              </div>
              <div style={{ marginTop: 10, fontSize: 12, color: 'var(--ink3)' }}>
                Optimal : {String(b.optimalHour[0]).padStart(2,'0')}h–{String(b.optimalHour[1]).padStart(2,'0')}h
              </div>
            </div>

            <div className="card" style={{ padding: 14, background: 'var(--bg)', border: '1px dashed var(--line2)' }}>
              <div className="label" style={{ marginBottom: 6 }}>Codex du biome</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {b.dex.map(id => (
                  <PokeSprite key={id} id={id} size={28} silhouette={!getCapturedSpecies().includes(id)} />
                ))}
              </div>
              <div style={{ marginTop: 8, fontSize: 11, color: 'var(--ink3)' }}>
                {b.dex.filter(id => getCapturedSpecies().includes(id)).length}/{b.dex.length} capturés
              </div>
            </div>
          </aside>
        </div>
      </div>
    </Shell>
  );
}

export default function BiomePage() {
  return (
    <Suspense fallback={<Shell><div style={{ padding: 40 }}>Chargement…</div></Shell>}>
      <BiomeContent />
    </Suspense>
  );
}
