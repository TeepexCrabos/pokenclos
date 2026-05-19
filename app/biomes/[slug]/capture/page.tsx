'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { Shell } from '@/components/shell';
import { PokeSprite, TypeChip, Gauge, BallIcon } from '@/components/ui';
import { BIOMES, biomeBg, WEATHER_FR, getPokemon, INITIAL_RESOURCES, BAIT_CAPTURE_MULT, LEGENDARY_IDS, assignGender } from '@/lib/data';
import { useGame } from '@/lib/game-context';
import { playPokemonCry, playCaptureSuccess, playCaptureFail } from '@/lib/audio';

function CaptureScreen() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const {
    inventory, addBall, addRes, addToElevage,
    elevage, swapPokemon,
    markSeenEverywhere, trapBait,
    gameHour, getTechState,
    gainXP, xpFromCapture, decreaseBiomeTrust, increaseBiomeTrust,
    recordCapture,
  } = useGame();

  const targetId = Number(searchParams.get('target') ?? 0);
  const b = BIOMES.find(x => x.id === params.slug);
  const sp = getPokemon(targetId);

  const [previewGender] = useState(() => assignGender(sp.id));
  const [ball, setBall] = useState(() => {
    const first = inventory.balls.find(b2 => b2.count > 0);
    return first?.id ?? 'pokeball';
  });
  const [bait, setBait] = useState<string | null>(trapBait);
  const [waited, setWaited] = useState(0);
  const [result, setResult] = useState<null | 'success' | 'fail' | 'fled'>(null);
  const [pendingSwap, setPendingSwap] = useState<number | null>(null);
  const [swapTarget, setSwapTarget] = useState<number | null>(null);
  const [throwing, setThrowing] = useState(false);
  const [throwKey, setThrowKey] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [failCount, setFailCount] = useState(0);

  useEffect(() => {
    playPokemonCry(sp.id);
    const t = setInterval(() => setWaited(s => s + 1), 1000);
    return () => clearInterval(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!b) {
    return <Shell><div style={{ padding: 40 }}>Biome introuvable.</div></Shell>;
  }

  const isNight = gameHour >= 20 || gameHour < 6;
  const hasTechCA1 = getTechState('CA-1') === 'on';
  const hasTechCA3 = getTechState('CA-3') === 'on';
  const maxFails = getTechState('CA-4') === 'on' ? 7 : 5;
  const warnThreshold = maxFails - 3;
  const weather = b.weathers[0] ?? 'sunny';

  // F-11 : nouvelle formule de capture
  function computeRate(ballId: string): number {
    const base = sp.captureRate / 255;
    const ballMult: Record<string, number> = {
      pokeball:   1.0,
      superball:  1.5,
      hyperball:  2.0,
      nightball:  isNight ? 3.0 : 1.0,
      chronoball: Math.min(1.0 + Math.floor(waited / 60) * 0.1, 4.0),
      floreball:  (b!.id === 'forest' || b!.id === 'prairie') ? 2.5 : 1.0,
    };
    const bm  = ballMult[ballId] ?? 1.0;
    const bm2 = bait
      ? (bait === 'bait_night' && !isNight ? 1.0 : (BAIT_CAPTURE_MULT[bait] ?? 1.0))
      : 1.0;
    const ca1Bonus = hasTechCA1 ? 1.1 : 1.0;
    const ca3Bonus = hasTechCA3 && isNight ? 1.2 : 1.0;
    const raw = base * bm * bm2 * ca1Bonus * ca3Bonus;
    return Math.min(Math.round(raw * 100), 95);
  }

  const pct = computeRate(ball);
  const tone = pct > 60 ? 'ok' : pct > 35 ? 'warn' : 'crit';

  const rarityLabels: Record<string, string> = {
    very_common: 'Très commun', common: 'Commun', uncommon: 'Peu commun',
    rare: 'Rare', very_rare: 'Très rare', legendary: 'Légendaire',
  };

  const selectedBallData = inventory.balls.find(x => x.id === ball);

  // F-12 : ressource droppée
  const dropRes = INITIAL_RESOURCES.find(r => r.id === sp.dropResource);

  // Baies disponibles (appâts craftés avec qty > 0)
  const availableBaits = inventory.resources.filter(r =>
    r.category === 'bait' && r.qty > 0
  );

  function doThrow() {
    if (throwing) return;
    setThrowing(true);
    setThrowKey(k => k + 1);
    setResult(null);

    setTimeout(() => {
      setThrowing(false);
      const r = computeRate(ball) / 100;
      const success = Math.random() < r;
      addBall(ball, -1);
      if (bait) addRes(bait, -1);
      if (success) {
        const added = addToElevage(sp.id, { gender: previewGender });
        markSeenEverywhere(sp.id);
        increaseBiomeTrust(b!.id, 5);
        gainXP(xpFromCapture(sp.rarity));
        recordCapture(sp.id, b!.id, ball, weather, Date.now());
        if (!added) setPendingSwap(sp.id);
        playCaptureSuccess();
        setResult('success');
      } else {
        const newFail = failCount + 1;
        setFailCount(newFail);
        decreaseBiomeTrust(b!.id, 5);
        playCaptureFail();
        if (newFail >= maxFails) {
          setResult('fled');
        } else {
          setResult('fail');
        }
      }
    }, 700);
  }

  return (
    <Shell>
      <div style={{ padding: '24px 36px', maxWidth: 1280, margin: '0 auto' }}>
        <div className="page-in" style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <Link href={`/biomes/${b.id}`} className="btn ghost" style={{ whiteSpace: 'nowrap' }}>← {b.label}</Link>
        </div>

        <div className="page-in grid-capture" style={{ gap: 24, animationDelay: '0.04s' }}>
          {/* Scène */}
          <div className="card" style={{
            position: 'relative', minHeight: 460, padding: 28, overflow: 'hidden',
            background: `radial-gradient(ellipse at 50% 70%, ${biomeBg(b.id)}33, transparent 60%), var(--panel)`,
          }}>
            <div className="grid-bg" style={{ position: 'absolute', inset: 0, opacity: 0.25 }} />

            {/* Flash résultat (derrière l'overlay texte) */}
            {result === 'success' && !pendingSwap && (
              <div key={`glow-${throwKey}`} className="capture-glow"
                   style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', pointerEvents: 'none', zIndex: 1 }} />
            )}
            {result === 'fail' && (
              <div key={`fail-${throwKey}`} className="capture-fail-flash"
                   style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', pointerEvents: 'none', zIndex: 1 }} />
            )}

            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', zIndex: 2 }}>
              <div key={throwKey} style={{ textAlign: 'center' }}
                   className={result === 'fail' && !pendingSwap ? 'poke-shake' : ''}>
                <PokeSprite id={sp.id} size={260} />
                <div className="display" style={{ fontSize: 34, marginTop: 6 }}>{sp.name}</div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                  {sp.types.map(t => <TypeChip key={t} t={t} />)}
                  <span className="pill">{rarityLabels[sp.rarity] ?? sp.rarity}</span>
                  {previewGender === 'N'
                    ? <span className="pill" title="Asexué">⊘ Asexué</span>
                    : previewGender === 'M'
                    ? <span className="pill" style={{ color: 'var(--blue)' }}>♂ Mâle</span>
                    : <span className="pill" style={{ color: 'var(--red)' }}>♀ Femelle</span>}
                </div>
                {dropRes && (
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 14, color: 'var(--ink2)', fontSize: 13 }}>
                    <span>{dropRes.icon} <b style={{ color: 'var(--ink)' }}>{dropRes.label}</b></span>
                  </div>
                )}
              </div>

              {/* Pokéball animée pendant le lancer */}
              {throwing && (
                <div key={`ball-${throwKey}`} style={{
                  position: 'absolute', bottom: 30, left: '50%', transform: 'translateX(-50%)',
                  pointerEvents: 'none', zIndex: 5,
                }}>
                  <div className="throw-ball" style={{
                    width: 30, height: 30, borderRadius: '50%',
                    background: `linear-gradient(180deg, ${selectedBallData?.color ?? 'var(--accent)'} 0 50%, #fff 50% 100%)`,
                    border: '2.5px solid var(--ink)', position: 'relative',
                  }}>
                    <div style={{
                      position: 'absolute', left: 0, right: 0,
                      top: 'calc(50% - 1.5px)', height: 3, background: 'var(--ink)',
                    }} />
                    <div style={{
                      position: 'absolute', left: '50%', top: '50%',
                      transform: 'translate(-50%,-50%)',
                      width: 8, height: 8, borderRadius: '50%',
                      background: '#fff', border: '2px solid var(--ink)',
                    }} />
                  </div>
                </div>
              )}
            </div>

            {result && !throwing && (
              <div className="fadein" style={{
                position: 'absolute', inset: 0, zIndex: 3,
                background: 'rgba(28,26,22,.6)', backdropFilter: 'blur(2px)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#fff', textAlign: 'center', padding: 30,
                flexDirection: 'column', gap: 0,
              }}>
                {pendingSwap !== null ? (
                  /* ── Mode échange ── */
                  <div style={{ width: '100%', maxWidth: 480, textAlign: 'left' }}>
                    <div className="display" style={{ fontSize: 28, marginBottom: 6, textAlign: 'center' }}>Enclos plein !</div>
                    <p style={{ opacity: 0.85, marginBottom: 14, textAlign: 'center', fontSize: 14 }}>
                      Choisissez un Pokémon à relâcher pour garder <b>{sp.name}</b>.
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
                      {elevage.filter(e => !e.isStarter).map(e => {
                        const selected = swapTarget === e.capturedAt;
                        return (
                          <button key={e.capturedAt} onClick={() => setSwapTarget(e.capturedAt!)}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 10,
                              padding: '8px 12px', borderRadius: 10,
                              border: `2px solid ${selected ? '#fff' : 'rgba(255,255,255,.3)'}`,
                              background: selected ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.08)',
                              cursor: 'pointer', color: '#fff', textAlign: 'left',
                            }}>
                            <PokeSprite id={e.id} size={36} />
                            <span style={{ fontSize: 13, fontWeight: 600, flex: 1 }}>{e.nick}</span>
                            <span style={{ fontSize: 12, opacity: 0.8, color: e.gender === 'M' ? 'var(--blue)' : e.gender === 'F' ? 'var(--red)' : 'rgba(255,255,255,.5)' }}>
                              {e.gender === 'M' ? '♂' : e.gender === 'F' ? '♀' : '⊘'}
                            </span>
                            <span style={{ fontSize: 12 }}>{e.drop.icon} {e.drop.name}</span>
                            <span style={{ fontSize: 11 }}>❤️ {Math.round(e.sante * 100)}%</span>
                          </button>
                        );
                      })}
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 14, justifyContent: 'center' }}>
                      <button className="btn" style={{ color: '#fff', borderColor: 'rgba(255,255,255,.4)', background: 'transparent' }}
                        onClick={() => router.push(`/biomes/${b!.id}`)}>
                        Relâcher {sp.name}
                      </button>
                      <button className="btn primary"
                        disabled={swapTarget === null || confirming}
                        onClick={() => {
                          if (swapTarget !== null && pendingSwap !== null) {
                            setConfirming(true);
                            swapPokemon(swapTarget, pendingSwap);
                            router.push('/elevage');
                          }
                        }}>
                        {confirming ? '⏳ Échange…' : "Confirmer l'échange"}
                      </button>
                    </div>
                  </div>
                ) : result === 'success' ? (
                  /* ── Succès normal ── */
                  <div>
                    <div className="display" style={{ fontSize: 48 }}>Capturé !</div>
                    <div style={{ marginTop: 8, opacity: 0.85 }}>
                      {sp.name} a rejoint votre élevage. (+{xpFromCapture(sp.rarity)} XP)
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 18 }}>
                      <button className="btn primary" onClick={() => router.push('/elevage')}>
                        Aller à l&apos;élevage
                      </button>
                      <Link href={`/biomes/${b!.id}?captured=${sp.id}`} className="btn">Retour au biome</Link>
                    </div>
                  </div>
                ) : result === 'fled' ? (
                  /* ── Fuite (anti-spam) ── */
                  <div>
                    <div className="display" style={{ fontSize: 48 }}>Fuité !</div>
                    <div style={{ marginTop: 8, opacity: 0.85 }}>
                      {sp.name} a pris peur et s&apos;est enfui. La confiance dans ce biome a baissé.
                    </div>
                    <Link href={`/biomes/${b!.id}?fled=${sp.id}`} className="btn primary" style={{ marginTop: 18, display: 'inline-block' }}>
                      Retour au biome
                    </Link>
                  </div>
                ) : (
                  /* ── Échec ── */
                  <div>
                    <div className="display" style={{ fontSize: 48 }}>Raté...</div>
                    {failCount >= warnThreshold && (
                      <div style={{ marginTop: 6, padding: '6px 14px', borderRadius: 8, background: 'rgba(196,90,74,.25)', fontSize: 13 }}>
                        ⚠️ {maxFails - failCount} échec{maxFails - failCount > 1 ? 's' : ''} restant{maxFails - failCount > 1 ? 's' : ''} avant fuite
                      </div>
                    )}
                    <div style={{ marginTop: 8, opacity: 0.85 }}>Essayez une ball plus puissante ou un appât.</div>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 18 }}>
                      <button className="btn primary" onClick={() => setResult(null)}>Réessayer</button>
                      <Link href={`/biomes/${b!.id}`} className="btn">Retour au biome</Link>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sélecteur */}
          <aside style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Conditions */}
            <div className="card" style={{ padding: 16 }}>
              <div className="label" style={{ marginBottom: 10 }}>Conditions</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span className="pill">{isNight ? '🌙 Nuit' : '☀️ Jour'}</span>
                <span className="pill">{WEATHER_FR[weather] ?? weather}</span>
                {bait && (
                  <span className="pill">
                    + {inventory.resources.find(r => r.id === bait)?.label ?? bait}
                    {' ×'}{((BAIT_CAPTURE_MULT[bait] ?? 1.0) * (bait === 'bait_night' && !isNight ? 0 : 1)).toFixed(1)}
                  </span>
                )}
              </div>
            </div>

            {/* Appâts */}
            <div className="card" style={{ padding: 16 }}>
              <div className="label" style={{ marginBottom: 10 }}>Choisir un appât</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                <button onClick={() => setBait(null)} className="card" style={{
                  padding: '8px 6px', cursor: 'pointer',
                  border: `2px solid ${bait === null ? 'var(--ink)' : 'var(--line)'}`,
                  background: 'var(--panel)', textAlign: 'center',
                }}>
                  <div style={{ fontSize: 18 }}>∅</div>
                  <div style={{ fontSize: 11, fontWeight: 600, marginTop: 3 }}>Aucun</div>
                  <div className="tab-num" style={{ fontSize: 10, color: 'var(--ink3)', marginTop: 2 }}>×1.0</div>
                </button>
                {availableBaits.map(r => {
                  const mult = BAIT_CAPTURE_MULT[r.id] ?? 1.0;
                  const sel = bait === r.id;
                  return (
                    <button key={r.id} onClick={() => setBait(r.id)} className="card" style={{
                      padding: '8px 6px', cursor: 'pointer',
                      border: `2px solid ${sel ? 'var(--ink)' : 'var(--line)'}`,
                      background: 'var(--panel)', textAlign: 'center',
                    }}>
                      <div style={{ fontSize: 18 }}>{r.icon}</div>
                      <div style={{ fontSize: 10, fontWeight: 600, marginTop: 3, lineHeight: 1.2 }}>{r.label}</div>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: 5, marginTop: 2 }}>
                        <span className="tab-num" style={{ fontSize: 10, color: 'var(--ink3)' }}>×{mult.toFixed(1)}</span>
                        <span className="tab-num" style={{ fontSize: 10, color: 'var(--ink3)' }}>·{r.qty}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
              {availableBaits.length === 0 && (
                <div style={{ fontSize: 12, color: 'var(--ink3)', marginTop: 6 }}>
                  Craftez des appâts dans l&apos;atelier pour améliorer vos chances.
                </div>
              )}
            </div>

            {/* Balls */}
            <div className="card" style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <div className="label">Choisir une Ball</div>
                <div className="tab-num" style={{ fontSize: 11, color: 'var(--ink3)' }}>attente {waited}s</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {inventory.balls.map(b2 => {
                  const pct2 = computeRate(b2.id);
                  const tone2 = pct2 > 60 ? 'ok' : pct2 > 35 ? 'warn' : 'crit';
                  const c2 = tone2 === 'ok' ? 'var(--green)' : tone2 === 'warn' ? 'var(--amber)' : 'var(--red)';
                  const sel = ball === b2.id;
                  const out = b2.count === 0;
                  return (
                    <button key={b2.id} className="card" disabled={out}
                      onClick={() => setBall(b2.id)}
                      style={{
                        padding: '10px 12px', textAlign: 'left',
                        cursor: out ? 'not-allowed' : 'pointer',
                        border: `2px solid ${sel ? 'var(--ink)' : 'var(--line)'}`,
                        background: 'var(--panel)', opacity: out ? 0.45 : 1,
                      }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <BallIcon color={b2.color} size={26} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <div style={{ fontWeight: 600, fontSize: 14 }}>{b2.name}</div>
                            <div className="tab-num" style={{ fontSize: 12, color: 'var(--ink3)' }}>{pct2}%</div>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 5 }}>
                            <div style={{ flex: 1, marginRight: 10 }}><Gauge value={pct2 / 100} kind={tone2} /></div>
                            <div className="tab-num" style={{ fontSize: 13, color: c2, fontWeight: 600 }}>{pct2}%</div>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                            <span style={{ fontSize: 11, color: 'var(--ink3)' }}>
                              {b2.id === 'chronoball'
                                ? `×${Math.min(1.0 + Math.floor(waited / 60) * 0.1, 4.0).toFixed(1)} actuel · max ×4.0`
                                : b2.note ?? ''}
                            </span>
                            <span className="tab-num" style={{ fontSize: 11, color: 'var(--ink3)' }}>×{b2.count} en stock</span>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <Link href={`/biomes/${b.id}`} className="btn ghost" style={{ flex: 1 }}>Laisser partir</Link>
              <button className="btn accent" onClick={doThrow}
                disabled={!selectedBallData || selectedBallData.count === 0 || throwing || result === 'fled'}
                style={{ flex: 2, transition: 'opacity .2s' }}>
                {throwing ? '⚡ En vol…' : `Lancer ${selectedBallData?.name ?? ''} · ${pct}%`}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </Shell>
  );
}

export default function CapturePage() {
  return (
    <Suspense fallback={<Shell><div style={{ padding: 40 }}>Chargement…</div></Shell>}>
      <CaptureScreen />
    </Suspense>
  );
}
