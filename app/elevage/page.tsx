'use client';

import { useState, useRef, useMemo } from 'react';
import { Shell } from '@/components/shell';
import { PokeSprite, TypeChip, Gauge } from '@/components/ui';
import { getPokemon, fmtCountdown, POKEDEX, INITIAL_RESOURCES, PEN_EXTENSIONS, PEN_MAX_EXTENSIONS, PEN_MAX_CAPACITY, BREED_COOLDOWN_MS, HATCH_DURATION_MS } from '@/lib/data';
import { useGame } from '@/lib/game-context';
import { useAuthGuard } from '@/hooks/useAuthGuard';
import { playFeed, playWater } from '@/lib/audio';

const GENDER_ICON: Record<string, { icon: string; color: string }> = {
  M: { icon: '♂', color: 'var(--blue)' },
  F: { icon: '♀', color: 'var(--red)' },
};

export default function ElevagePage() {
  useAuthGuard();
  const {
    elevage, eggs, penCap, penExtensions, feedAll, waterAll,
    feedOne, waterOne, feedMeat, getRes, sellPokemon, extendPen, nextPenCost,
    inventory, getTechState, xpFromSell, trainer, tryBreed, hatchEggManual, installItem,
  } = useGame();

  const [flash, setFlash] = useState<{ idxs: number[]; type: 'feed' | 'water' | 'meat' } | null>(null);
  const [sortBy, setSortBy] = useState<'default' | 'name' | 'happiness' | 'hunger' | 'thirst'>('default');
  const [pendingHatchEggId, setPendingHatchEggId] = useState<string | null>(null);
  // breedA / breedB store capturedAt timestamps (unique IDs for each enclos entry)
  const [breedA, setBreedA] = useState<number | null>(null);
  const [breedB, setBreedB] = useState<number | null>(null);
  const [breedMsg, setBreedMsg] = useState<string | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const now = Date.now();

  function handleFeedOne(i: number) {
    feedOne(i);
    playFeed();
    clearTimeout(flashTimer.current);
    setFlash({ idxs: [i], type: 'feed' });
    flashTimer.current = setTimeout(() => setFlash(null), 800);
  }

  function handleWaterOne(i: number) {
    waterOne(i);
    playWater();
    clearTimeout(flashTimer.current);
    setFlash({ idxs: [i], type: 'water' });
    flashTimer.current = setTimeout(() => setFlash(null), 800);
  }

  function handleFeedOneMeat(i: number) {
    feedMeat(i);
    playFeed();
    clearTimeout(flashTimer.current);
    setFlash({ idxs: [i], type: 'meat' });
    flashTimer.current = setTimeout(() => setFlash(null), 800);
  }

  function handleFeedAll() {
    const oranCount   = oranLeft;
    const viandeCount = viandeLeft;
    if (oranCount === 0 && viandeCount === 0) return;
    const hungry = elevage
      .map((e, i) => ({ e, i }))
      .filter(x => x.e.faim < 0.95)
      .sort((a, b) => a.e.faim - b.e.faim);
    const total = Math.min(hungry.length, oranCount + viandeCount);
    const fedIdxs = hungry.slice(0, total).map(x => x.i);
    if (fedIdxs.length === 0) return;
    feedAll();
    playFeed();
    clearTimeout(flashTimer.current);
    setFlash({ idxs: fedIdxs, type: 'feed' });
    flashTimer.current = setTimeout(() => setFlash(null), 800);
  }

  function handleWaterAll() {
    const waterCount = getRes('water');
    if (waterCount === 0) return;
    const thirsty = elevage
      .map((e, i) => ({ e, i }))
      .filter(x => x.e.soif < 0.95)
      .sort((a, b) => a.e.soif - b.e.soif);
    const wateredIdxs = thirsty.slice(0, waterCount).map(x => x.i);
    if (wateredIdxs.length === 0) return;
    waterAll();
    playWater();
    clearTimeout(flashTimer.current);
    setFlash({ idxs: wateredIdxs, type: 'water' });
    flashTimer.current = setTimeout(() => setFlash(null), 800);
  }

  const oranLeft    = inventory.resources.find(r => r.id === 'oran')?.qty    ?? 0;
  const waterLeft   = inventory.resources.find(r => r.id === 'water')?.qty   ?? 0;
  const viandeLeft  = inventory.resources.find(r => r.id === 'viande')?.qty  ?? 0;
  const feederStock   = inventory.resources.find(r => r.id === 'feeder')?.qty   ?? 0;
  const watererStock  = inventory.resources.find(r => r.id === 'waterer')?.qty  ?? 0;
  const wat2Stock     = inventory.resources.find(r => r.id === 'wat2')?.qty     ?? 0;
  const cushionStock  = inventory.resources.find(r => r.id === 'cushion')?.qty  ?? 0;

  const isMaxed       = penExtensions >= PEN_MAX_EXTENSIONS;
  const nextExt       = isMaxed ? null : PEN_EXTENSIONS[penExtensions];
  const cost          = nextPenCost();
  const el7Active     = getTechState('EL-7') === 'on';
  const trainerLevel  = trainer?.level ?? 0;
  const levelOk       = !nextExt || trainerLevel >= nextExt.minTrainerLevel;
  const hasStone      = (inventory.resources.find(r => r.id === 'stone')?.qty ?? 0) >= cost.stone;
  const hasNut        = (inventory.resources.find(r => r.id === 'nut')?.qty   ?? 0) >= cost.nut;
  const hasSilk       = (inventory.resources.find(r => r.id === 'silk')?.qty  ?? 0) >= cost.silk;
  const canExtend     = !isMaxed && levelOk && hasStone && hasNut && hasSilk;

  const missingRes: string[] = [];
  if (nextExt && !hasStone) missingRes.push(`🪨 ${cost.stone - (inventory.resources.find(r => r.id === 'stone')?.qty ?? 0)} stone`);
  if (nextExt && !hasNut)   missingRes.push(`🌰 ${cost.nut   - (inventory.resources.find(r => r.id === 'nut')?.qty   ?? 0)} nut`);
  if (nextExt && !hasSilk)  missingRes.push(`🕸️ ${cost.silk  - (inventory.resources.find(r => r.id === 'silk')?.qty  ?? 0)} silk`);

  function formatRemainingTime(ms: number): string {
    if (ms < 60_000) return '<1 min';
    if (ms < 3_600_000) return `${Math.floor(ms / 60_000)} min`;
    const h = Math.floor(ms / 3_600_000);
    const m = Math.floor((ms % 3_600_000) / 60_000);
    return m > 0 ? `${h}h${m}min` : `${h}h`;
  }

  // Breeding compatibility: parentA selected → filter parentB to same species, opposite gender, not on cooldown
  const sortedElevageWithIdx = useMemo(() => {
    const withIdx = elevage.map((e, i) => ({ e, i }));
    if (sortBy === 'default') return withIdx;
    return [...withIdx].sort((a, b) => {
      if (a.e.isStarter !== b.e.isStarter) return a.e.isStarter ? -1 : 1;
      if (sortBy === 'name') return a.e.nick.localeCompare(b.e.nick, 'fr');
      if (sortBy === 'happiness') return b.e.bonheur - a.e.bonheur;
      if (sortBy === 'hunger')    return a.e.faim - b.e.faim;
      if (sortBy === 'thirst')    return a.e.soif - b.e.soif;
      return 0;
    });
  }, [elevage, sortBy]);

  const parentA = breedA !== null ? elevage.find(e => e.capturedAt === breedA) : null;
  const compatibleForB = parentA
    ? elevage.filter(e =>
        e.capturedAt !== breedA &&
        e.id === parentA.id &&
        e.gender !== 'N' &&
        e.gender !== parentA.gender &&
        !(e.breedCooldownUntil && e.breedCooldownUntil > now)
      )
    : [];
  const availableForA = elevage.filter(e => e.gender !== 'N');

  return (
    <Shell>
      <div className="page-in" style={{ padding: '30px 36px', maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div className="label">Enclos</div>
            <h1 className="display" style={{ fontSize: 32, margin: '4px 0 2px' }}>
              Élevage · {elevage.length}/{penCap}
            </h1>
            <div style={{ color: 'var(--ink2)' }}>Nourrir · abreuver · récolter.</div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <select
              value={sortBy}
              onChange={ev => setSortBy(ev.target.value as typeof sortBy)}
              style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--panel)', fontSize: 12, color: 'var(--ink2)' }}>
              <option value="default">Trier : défaut</option>
              <option value="name">Trier : nom</option>
              <option value="happiness">Trier : bonheur ↓</option>
              <option value="hunger">Trier : faim ↑</option>
              <option value="thirst">Trier : soif ↑</option>
            </select>
            <button className="btn" onClick={handleFeedAll} disabled={oranLeft === 0 && viandeLeft === 0}>
              🫐 Nourrir tous
              <span suppressHydrationWarning className="tab-num" style={{ marginLeft: 6, color: 'var(--ink3)', fontSize: 11 }}>×{oranLeft}</span>
              {viandeLeft > 0 && <span suppressHydrationWarning className="tab-num" style={{ marginLeft: 4, color: 'var(--ink3)', fontSize: 11 }}>· 🥩×{viandeLeft}</span>}
            </button>
            <button className="btn" onClick={handleWaterAll} disabled={waterLeft === 0}>
              💧 Abreuver tous
              <span suppressHydrationWarning className="tab-num" style={{ marginLeft: 6, color: 'var(--ink3)', fontSize: 11 }}>×{waterLeft}</span>
            </button>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
              <button
                className="btn primary"
                disabled={!canExtend}
                onClick={() => extendPen()}
                style={{ whiteSpace: 'nowrap' }}>
                {isMaxed
                  ? `Capacité max atteinte (${PEN_MAX_CAPACITY})`
                  : `+ Étendre l'enclos (ext. ${penExtensions + 1}/${PEN_MAX_EXTENSIONS})`}
              </button>
              {isMaxed ? null : !levelOk ? (
                <div style={{ fontSize: 11, color: 'var(--amber)', textAlign: 'right' }}>
                  Niveau {nextExt!.minTrainerLevel} requis (tu es niv. {trainerLevel})
                </div>
              ) : missingRes.length > 0 ? (
                <div style={{ fontSize: 11, color: 'var(--red)', textAlign: 'right' }}>
                  Manque : {missingRes.join(', ')}
                </div>
              ) : (
                <div style={{ fontSize: 11, color: 'var(--ink3)', textAlign: 'right' }}>
                  🪨×{cost.stone} + 🌰×{cost.nut} + 🕸️×{cost.silk} → {nextExt!.capacity} places
                  {el7Active && <span style={{ color: 'var(--green)', marginLeft: 6 }}>-30% (EL-7)</span>}
                </div>
              )}
            </div>
          </div>
        </div>

        {elevage.length === 0 && eggs.length === 0 ? (
          <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--ink3)' }}>
            <div style={{ fontSize: 32, marginBottom: 10 }}>🧬</div>
            <div className="display" style={{ fontSize: 20, marginBottom: 6 }}>L&apos;enclos est vide</div>
            <div style={{ fontSize: 14 }}>Capturez des Pokémon dans les biomes pour les élever ici.</div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
            {sortedElevageWithIdx.map(({ e, i }, displayIdx) => {
              const sp = getPokemon(e.id);
              const critical = e.faim < 0.15 || e.soif < 0.15 || e.sante < 0.35;
              const k = e.capturedAt?.toString() ?? `idx-${i}`;
              const genderMeta = e.gender ? GENDER_ICON[e.gender] : null;
              return (
                <div key={k} className="card card-hover fadein" style={{
                  padding: 14, position: 'relative',
                  borderColor: critical ? 'rgba(196,90,74,.4)' : 'var(--line)',
                  animationDelay: `${displayIdx * 0.05}s`,
                }}>
                  {flash?.idxs.includes(i) && (
                    <div className="fadein" style={{
                      position: 'absolute', top: 10, left: '50%', transform: 'translateX(-50%)',
                      background: flash.type === 'feed' ? 'rgba(106,155,90,0.92)' : flash.type === 'meat' ? 'rgba(176,90,74,0.92)' : 'rgba(90,127,176,0.92)',
                      color: '#fff', borderRadius: 999, padding: '3px 10px',
                      fontSize: 12, fontWeight: 600, zIndex: 10, whiteSpace: 'nowrap',
                      pointerEvents: 'none',
                    }}>
                      {flash.type === 'feed' ? '+🫐 Nourri !' : flash.type === 'meat' ? '+🥩 Nourri !' : '+💧 Abreuvé !'}
                    </div>
                  )}
                  {critical && (
                    <span className="pill pulse" style={{
                      position: 'absolute', right: 12, top: 12,
                      background: 'var(--red)', color: '#fff', fontSize: 10,
                    }}>! urgent</span>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{
                      width: 64, height: 64, borderRadius: 12, background: 'var(--bg)',
                      border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <PokeSprite id={e.id} size={56} shiny={e.rareForm} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
                        <div className="display" style={{ fontSize: 17, lineHeight: 1 }}>{e.nick}</div>
                        {genderMeta && (
                          <span style={{ fontSize: 13, color: genderMeta.color, lineHeight: 1 }}>{genderMeta.icon}</span>
                        )}
                        {e.gender === 'N' && (
                          <span style={{ fontSize: 11, color: 'var(--ink3)', lineHeight: 1 }} title="Stérile">⊘</span>
                        )}
                        {e.rareForm && <span title="Forme rare (EL-4)" style={{ fontSize: 13 }}>✨</span>}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--ink3)', marginBottom: 5 }}>{sp.name}</div>
                      {e.breedCooldownUntil && e.breedCooldownUntil > now && (
                        <div style={{
                          fontSize: 10, color: 'var(--ink3)',
                          background: 'var(--bg)', borderRadius: 4,
                          padding: '2px 6px', marginBottom: 4, display: 'inline-block',
                        }}>
                          💤 Repos {formatRemainingTime(e.breedCooldownUntil - now)}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {sp.types.map(t => <TypeChip key={t} t={t} />)}
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {[
                      { k: 'Faim',    v: e.faim,    icon: '🫐' },
                      { k: 'Soif',    v: e.soif,    icon: '💧' },
                      { k: 'Bonheur', v: e.bonheur, icon: '⭐' },
                      { k: 'Santé',   v: e.sante,   icon: '❤️' },
                    ].map(g => (
                      <div key={g.k} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 13, width: 18, textAlign: 'center' }}>{g.icon}</span>
                        <div style={{ flex: 1 }}><Gauge value={g.v} /></div>
                        <span className="tab-num" style={{ fontSize: 11, color: 'var(--ink3)', width: 32, textAlign: 'right' }}>
                          {Math.round(g.v * 100)}%
                        </span>
                      </div>
                    ))}
                  </div>

                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    marginTop: 12, padding: '8px 10px', background: 'var(--bg)', borderRadius: 8,
                  }}>
                    <span style={{ fontSize: 14 }}>{e.drop.icon}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 600 }}>{e.drop.name}</div>
                      <div className="tab-num" style={{ fontSize: 10.5, color: 'var(--ink3)' }}>
                        prochain · {fmtCountdown(e.drop.t)}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                    <button className="btn" onClick={() => handleFeedOne(i)} disabled={oranLeft === 0 || e.faim >= 0.95}
                      style={{ flex: 1, padding: '7px 0', fontSize: 12, opacity: e.faim >= 0.95 ? 0.4 : 1 }}>🫐</button>
                    <button className="btn" onClick={() => handleFeedOneMeat(i)} disabled={viandeLeft === 0 || e.faim >= 0.95}
                      style={{ flex: 1, padding: '7px 0', fontSize: 12, opacity: (viandeLeft === 0 || e.faim >= 0.95) ? 0.4 : 1 }}>🥩</button>
                    <button className="btn" onClick={() => handleWaterOne(i)} disabled={waterLeft === 0 || e.soif >= 0.95}
                      style={{ flex: 1, padding: '7px 0', fontSize: 12, opacity: e.soif >= 0.95 ? 0.4 : 1 }}>💧</button>
                    {!e.isStarter && e.capturedAt && (
                      <button className="btn ghost" style={{ flex: 1, padding: '7px 0', fontSize: 12, color: 'var(--red)' }}
                        onClick={() => {
                          const pokemon = POKEDEX.find(p => p.id === e.id);
                          const xpGain = xpFromSell(pokemon?.rarity ?? 'common');
                          if (window.confirm(`Vendre ${e.nick} ? (+${xpGain} XP)`)) sellPokemon(e.capturedAt!);
                        }}>
                        Vendre
                      </button>
                    )}
                  </div>

                  {/* Objets installables */}
                  <div style={{ marginTop: 10, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                    <div className="label" style={{ fontSize: 10, marginBottom: 6 }}>Équiper</div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {([
                        { id: 'feeder',  icon: '🍽️', name: 'Mangeoire',         stock: feederStock,  untilKey: 'feeder'  },
                        { id: 'waterer', icon: '🚰', name: 'Abreuvoir basique',  stock: watererStock, untilKey: 'waterer' },
                        { id: 'wat2',    icon: '🪣', name: 'Abreuvoir amélioré', stock: wat2Stock,    untilKey: 'waterer' },
                        { id: 'cushion', icon: '🛋️', name: 'Coussin',            stock: cushionStock, untilKey: 'cushion' },
                      ] as const).map(item => {
                        const until = item.untilKey === 'feeder' ? e.feederUntil
                          : item.untilKey === 'waterer' ? e.watererUntil
                          : e.cushionUntil;
                        const remaining = until && until > now ? until - now : 0;
                        // Pour l'abreuvoir : une seule pill pour les deux items (slot partagé)
                        if (item.id === 'waterer' && remaining > 0) return null;
                        if (item.id === 'wat2' && remaining > 0) {
                          return (
                            <span key="waterer-active" className="pill" style={{ fontSize: 11, background: 'rgba(106,155,90,.18)', color: 'var(--green)', padding: '4px 9px' }}>
                              🪣 Abreuvoir · {formatRemainingTime(remaining)}
                            </span>
                          );
                        }
                        if (item.untilKey !== 'waterer' && remaining > 0) {
                          return (
                            <span key={item.id} className="pill" style={{ fontSize: 11, background: 'rgba(106,155,90,.18)', color: 'var(--green)', padding: '4px 9px' }}>
                              {item.icon} {item.name} · {formatRemainingTime(remaining)}
                            </span>
                          );
                        }
                        // Slot abreuvoir occupé : masquer les deux boutons
                        if ((item.id === 'waterer' || item.id === 'wat2') && e.watererUntil && e.watererUntil > now) return null;
                        return (
                          <button key={item.id} className="btn ghost"
                            style={{ fontSize: 11, padding: '5px 10px', opacity: item.stock === 0 ? 0.35 : 1 }}
                            disabled={item.stock === 0 || !e.capturedAt}
                            onClick={() => installItem(e.capturedAt!, item.id)}>
                            {item.icon} {item.name}{item.stock > 0 ? ` ×${item.stock}` : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Section reproduction EL-2 */}
        <div style={{ marginTop: 28 }}>
          <div className="label" style={{ marginBottom: 10 }}>Reproduction</div>
          {getTechState('EL-2') !== 'on' ? (
            <div className="card" style={{ padding: 16, color: 'var(--ink3)', fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              🔒 Reproduction verrouillée — débloquez <strong>EL-2 Couvée</strong> dans l&apos;arbre de technologies.
            </div>
          ) : (
            <div className="card" style={{ padding: 16 }}>
              <div style={{ fontSize: 12, color: 'var(--ink3)', marginBottom: 10 }}>
                Règles : même espèce · genres opposés · bonheur ≥ 50% · cooldown 2h
                {getTechState('EL-3') === 'on' && <span style={{ color: 'var(--green)', marginLeft: 6 }}>Incubation 1h (EL-3)</span>}
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 12, color: 'var(--ink3)' }}>Parent 1</span>
                  <select
                    value={breedA ?? ''}
                    onChange={e2 => { setBreedA(Number(e2.target.value) || null); setBreedB(null); }}
                    style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--panel)', fontSize: 13 }}>
                    <option value="">— Choisir —</option>
                    {availableForA.map(e2 => {
                      const onCooldown = e2.breedCooldownUntil && e2.breedCooldownUntil > now;
                      const label = `${e2.nick} (${e2.gender}) ${Math.round(e2.bonheur * 100)}%${onCooldown ? ' 💤' : ''}`;
                      return <option key={e2.capturedAt ?? e2.id} value={e2.capturedAt ?? 0} disabled={!!onCooldown}>{label}</option>;
                    })}
                  </select>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 12, color: 'var(--ink3)' }}>Parent 2</span>
                  <select
                    value={breedB ?? ''}
                    onChange={e2 => setBreedB(Number(e2.target.value) || null)}
                    disabled={!breedA}
                    style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--panel)', fontSize: 13, opacity: breedA ? 1 : 0.5 }}>
                    <option value="">— Choisir —</option>
                    {compatibleForB.map(e2 => {
                      const label = `${e2.nick} (${e2.gender}) ${Math.round(e2.bonheur * 100)}%`;
                      return <option key={e2.capturedAt ?? e2.id} value={e2.capturedAt ?? 0}>{label}</option>;
                    })}
                  </select>
                </div>
                <button className="btn primary"
                  disabled={breedA === null || breedB === null}
                  onClick={() => {
                    if (breedA === null || breedB === null) return;
                    const ok = tryBreed(breedA, breedB);
                    if (ok) { setBreedMsg('✓ Œuf pondu !'); setBreedA(null); setBreedB(null); }
                    else setBreedMsg('✗ Reproduction échouée');
                    setTimeout(() => setBreedMsg(null), 3000);
                  }}>
                  🥚 Pondre un œuf
                </button>
              </div>
              {breedMsg && <div style={{ marginTop: 8, fontSize: 13, color: breedMsg.startsWith('✓') ? 'var(--green)' : 'var(--red)' }}>{breedMsg}</div>}
              {parentA && compatibleForB.length === 0 && (
                <div style={{ marginTop: 8, fontSize: 12, color: 'var(--ink3)' }}>
                  Aucun partenaire compatible pour {parentA.nick} — il faut un(e) {POKEDEX.find(p => p.id === parentA.id)?.name} de genre opposé.
                </div>
              )}
            </div>
          )}
        </div>

        {eggs.length > 0 && (
          <div style={{ marginTop: 28 }}>
            <div className="label" style={{ marginBottom: 10 }}>Incubation</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
              {eggs.map(egg => {
                const remaining = Math.max(0, egg.hatchAt - now);
                const created = egg.createdAt ?? egg.laidAt ?? (egg.hatchAt - HATCH_DURATION_MS);
                const progress = Math.max(0, Math.min(1, 1 - remaining / (egg.hatchAt - created)));
                const sp = POKEDEX.find(p => p.id === egg.speciesId);
                const ready = remaining === 0;
                return (
                  <div key={egg.id} className="card" style={{
                    padding: 14, textAlign: 'center',
                    borderColor: ready ? 'var(--green)' : 'var(--line)',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 10, alignItems: 'center' }}>
                      {sp && <PokeSprite id={sp.id} size={40} />}
                      <img
                        src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/egg.png"
                        alt="Œuf"
                        width={64}
                        height={64}
                        style={{ imageRendering: 'pixelated' }}
                      />
                    </div>
                    <div className="display" style={{ fontSize: 14, marginBottom: 4 }}>
                      Œuf de {sp?.name ?? '???'}
                    </div>
                    <div className="tab-num" style={{ fontSize: 11, color: ready ? 'var(--green)' : 'var(--ink3)' }}>
                      {ready ? '✓ Prêt à éclore !' : `éclosion dans ${fmtCountdown(Math.round(remaining / 1000))}`}
                    </div>
                    <div style={{ marginTop: 8 }}>
                      <Gauge value={progress} kind={ready ? 'ok' : 'warn'} />
                    </div>
                    {ready && (
                      <button className="btn primary" style={{ marginTop: 10, width: '100%', fontSize: 13 }}
                        onClick={() => {
                          const res = hatchEggManual(egg.id);
                          if (res === 'full') setPendingHatchEggId(egg.id);
                        }}>
                        Éclore !
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Overlay vente si enclos plein */}
            {pendingHatchEggId && (() => {
              const egg = eggs.find(e => e.id === pendingHatchEggId);
              const sp = egg ? POKEDEX.find(p => p.id === egg.speciesId) : null;
              return (
                <div className="fadein" style={{
                  position: 'fixed', inset: 0, zIndex: 100,
                  background: 'rgba(28,26,22,.72)', backdropFilter: 'blur(3px)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  padding: 24,
                }}>
                  <div style={{ width: '100%', maxWidth: 480, textAlign: 'left', color: '#fff' }}>
                    <div className="display" style={{ fontSize: 26, marginBottom: 8, textAlign: 'center' }}>
                      Enclos plein !
                    </div>
                    {sp && (
                      <p style={{ opacity: 0.85, marginBottom: 14, textAlign: 'center', fontSize: 14 }}>
                        Vendez un Pokémon pour faire éclore l&apos;œuf de <b>{sp.name}</b>.
                      </p>
                    )}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 260, overflowY: 'auto' }}>
                      {elevage.filter(e => !e.isStarter).map(e => {
                        const esp = getPokemon(e.id);
                        const xpGain = xpFromSell(esp.rarity);
                        return (
                          <div key={e.capturedAt} style={{
                            display: 'flex', alignItems: 'center', gap: 10,
                            padding: '8px 12px', borderRadius: 10,
                            border: '1px solid rgba(255,255,255,.2)',
                            background: 'rgba(255,255,255,.08)',
                          }}>
                            <PokeSprite id={e.id} size={36} shiny={e.rareForm} />
                            <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>{e.nick}</span>
                            <span style={{ fontSize: 12, opacity: 0.75, color: e.gender === 'M' ? '#8ab4f8' : e.gender === 'F' ? '#f28b82' : 'rgba(255,255,255,.4)' }}>
                              {e.gender === 'M' ? '♂' : e.gender === 'F' ? '♀' : '⊘'}
                            </span>
                            <span style={{ fontSize: 12, opacity: 0.75 }}>{e.drop.icon} {e.drop.name}</span>
                            <button className="btn" style={{ fontSize: 12, color: '#f28b82', borderColor: 'rgba(242,139,130,.4)', background: 'transparent', padding: '4px 10px' }}
                              onClick={() => {
                                if (window.confirm(`Vendre ${e.nick} ? (+${xpGain} XP)`)) {
                                  sellPokemon(e.capturedAt!);
                                  setTimeout(() => {
                                    const res = hatchEggManual(pendingHatchEggId!);
                                    if (res === 'ok') setPendingHatchEggId(null);
                                  }, 50);
                                }
                              }}>
                              Vendre (+{xpGain} XP)
                            </button>
                          </div>
                        );
                      })}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
                      <button className="btn" style={{ color: '#fff', borderColor: 'rgba(255,255,255,.35)', background: 'transparent' }}
                        onClick={() => setPendingHatchEggId(null)}>
                        Annuler
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </Shell>
  );
}
