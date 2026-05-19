'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useGame } from '@/lib/game-context';
import { useQuests } from '@/lib/quests/quest-context';
import { useAchievements } from '@/lib/achievements/achievement-context';
import { xpToNextLevel } from '@/lib/data';
import { PokeSprite, BallIcon } from './ui';
import { isSfxMuted, toggleSfxMuted, playButtonClick, playLevelUp, playToast } from '@/lib/audio';
import { isMusicMuted, toggleMusicMuted, playTrack, stopMusic, getTrackForPath } from '@/lib/music';

// ── Indicateur de lag ──────────────────────────────────────────────
function PokeballSpinnerEl({ size = 18 }: { size?: number }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: 'linear-gradient(180deg, var(--accent) 0 50%, #fff 50% 100%)',
      border: '2px solid var(--ink)', position: 'relative',
      animation: 'pokeball-spin 0.7s linear infinite',
    }}>
      <div style={{
        position: 'absolute', left: 0, right: 0,
        top: 'calc(50% - 1px)', height: 2, background: 'var(--ink)',
      }} />
      <div style={{
        position: 'absolute', left: '50%', top: '50%',
        transform: 'translate(-50%,-50%)',
        width: size * 0.36, height: size * 0.36,
        borderRadius: '50%', background: '#fff', border: '1.5px solid var(--ink)',
      }} />
    </div>
  );
}

function FenceIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ display: 'block' }}>
      <path d="M2,18 L2,5 L3.5,2.5 L5,5 L5,18 Z" fill="currentColor" />
      <path d="M8.75,18 L8.75,5 L10.25,2.5 L11.75,5 L11.75,18 Z" fill="currentColor" />
      <path d="M15.5,18 L15.5,5 L17,2.5 L18.5,5 L18.5,18 Z" fill="currentColor" />
      <rect x="1" y="8" width="19" height="2" rx="1" fill="currentColor" opacity="0.75" />
      <rect x="1" y="13" width="19" height="2" rx="1" fill="currentColor" opacity="0.75" />
    </svg>
  );
}

function PokedexIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="1.5" width="16" height="17" rx="3" fill="var(--accent)" />
      <rect x="3.5" y="3" width="13" height="7.5" rx="1.5" fill="#e87a5a" />
      <rect x="4.5" y="4" width="7" height="5" rx="1.5" fill="#fff" opacity="0.95" />
      <rect x="2" y="10.5" width="16" height="1" fill="var(--ink)" opacity="0.2" />
      <circle cx="5.5" cy="14.5" r="2" fill="#fff" opacity="0.9" />
      <circle cx="5.5" cy="14.5" r="1" fill="#e87a5a" />
      <rect x="9.5" y="13.5" width="6" height="1.5" rx="0.75" fill="#fff" opacity="0.6" />
      <rect x="9.5" y="16" width="4" height="1.5" rx="0.75" fill="#fff" opacity="0.4" />
    </svg>
  );
}

const NAV: { href: string; label: string; icon: React.ReactNode }[] = [
  { href: '/biomes',  label: 'Biomes',  icon: '🗺️' },
  { href: '/elevage', label: 'Élevage', icon: <FenceIcon size={15} /> },
  { href: '/craft',   label: 'Atelier', icon: '⚗️' },
  { href: '/tech',    label: 'Tech',    icon: '🔮' },
  { href: '/journal', label: 'Journal', icon: '📖' },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const { trainer, logout, inventory, dexFound, elevage, techPoints, dropToasts, clearDropToasts, getCapturedSpecies } = useGame();
  const { dailyQuests, weeklyQuests, mainQuests } = useQuests();
  const { pendingClaims } = useAchievements();
  const journalPending = useMemo(() => {
    const questPending = [...dailyQuests, ...weeklyQuests, ...mainQuests].filter(q => q.status === 'completed').length;
    return questPending + pendingClaims.length;
  }, [dailyQuests, weeklyQuests, mainQuests, pendingClaims]);
  const pathname = usePathname();
  const router = useRouter();

  // Évite le mismatch SSR : le serveur rend trainer=null, le client lit localStorage
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Verrou onglet unique via BroadcastChannel
  const [tabBlocked, setTabBlocked] = useState(false);
  const tabBlockedRef = useRef(false);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('pokenclos');
    ch.postMessage('open');
    ch.onmessage = (e: MessageEvent) => {
      if (e.data === 'open') ch.postMessage('taken');
      if (e.data === 'taken') { tabBlockedRef.current = true; setTabBlocked(true); }
    };
    return () => ch.close();
  }, []);

  const [confirmLogout, setConfirmLogout] = useState(false);
  const [levelUpMsg, setLevelUpMsg] = useState<string | null>(null);
  const prevLevel = useRef<number | undefined>(undefined);
  const prevToastLen = useRef(dropToasts.length);
  const prevJournalPending = useRef(journalPending);
  const [notifToasts, setNotifToasts] = useState<Array<{ id: number; text: string }>>([]);

  // Indicateur de lag — setInterval(300ms) au lieu de RAF(60fps) pour économiser le CPU
  const lagRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let lastTime = Date.now();
    let hideTimer: ReturnType<typeof setTimeout>;
    const t = setInterval(() => {
      const now = Date.now();
      const delta = now - lastTime;
      lastTime = now;
      const el = lagRef.current;
      if (el && delta > 500) {
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
          if (!lagRef.current) return;
          lagRef.current.style.opacity = '0';
          lagRef.current.style.pointerEvents = 'none';
        }, 900);
      }
    }, 300);
    return () => { clearInterval(t); clearTimeout(hideTimer); };
  }, []);

  // Son sur tous les boutons .btn (silencieux si onglet bloqué)
  useEffect(() => {
    function onBtnClick(e: MouseEvent) {
      if (tabBlockedRef.current) return;
      if ((e.target as HTMLElement).closest('.btn')) playButtonClick();
    }
    document.addEventListener('click', onBtnClick);
    return () => document.removeEventListener('click', onBtnClick);
  }, []);
  const [sfxMuted, setSfxMuted] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('pk:soundMuted') === 'true';
  });
  const [musicMuted, setMusicMutedState] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('pk:musicMuted') === 'true';
  });

  useEffect(() => {
    if (!trainer) return;
    if (prevLevel.current !== undefined && trainer.level > prevLevel.current) {
      setLevelUpMsg(`Niveau ${trainer.level} !`);
      playLevelUp();
      const t = setTimeout(() => setLevelUpMsg(null), 2500);
      prevLevel.current = trainer.level;
      return () => clearTimeout(t);
    }
    prevLevel.current = trainer.level;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainer?.level]);

  // Son quand un nouveau toast apparaît (V19-03)
  useEffect(() => {
    if (dropToasts.length > prevToastLen.current) {
      playToast();
    }
    prevToastLen.current = dropToasts.length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dropToasts.length]);

  // Notif toast quand une quête/succès est prête à récupérer (V19-04)
  useEffect(() => {
    if (journalPending > prevJournalPending.current) {
      const id = Date.now();
      setNotifToasts(prev => [...prev.slice(-2), { id, text: '📖 Récompense prête dans le Journal !' }]);
      playToast();
      setTimeout(() => setNotifToasts(prev => prev.filter(t => t.id !== id)), 5000);
    }
    prevJournalPending.current = journalPending;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journalPending]);

  // Loader de navigation entre pages
  const [navigating, setNavigating] = useState(false);
  const navPathRef = useRef(pathname);
  useEffect(() => {
    if (pathname !== navPathRef.current) {
      navPathRef.current = pathname;
      setNavigating(false);
    }
  }, [pathname]);
  useEffect(() => {
    if (!navigating) return;
    const t = setTimeout(() => setNavigating(false), 30000);
    return () => clearTimeout(t);
  }, [navigating]);
  useEffect(() => {
    function onLinkClick(e: MouseEvent) {
      const a = (e.target as HTMLElement).closest('a[href]');
      if (!a) return;
      const href = a.getAttribute('href');
      const target = a.getAttribute('target');
      if (!href) return;
      if (!href.startsWith('/')) return;
      if (target && target.startsWith('_')) return;
      const hrefPath = href.split('?')[0].split('#')[0];
      if (hrefPath === pathname) return;
      setNavigating(true);
    }
    document.addEventListener('click', onLinkClick);
    return () => document.removeEventListener('click', onLinkClick);
  }, [pathname]);

  // Musique d'ambiance selon la page
  useEffect(() => {
    if (!trainer) return;
    if (musicMuted) { stopMusic(); return; }
    playTrack(getTrackForPath(pathname));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, trainer?.name, musicMuted]);

  // Arrêter la musique si déconnecté
  useEffect(() => {
    if (!trainer) stopMusic();
  }, [trainer]);

  const dexCount = useMemo(
    () => new Set([...Object.values(dexFound).flat(), ...getCapturedSpecies()]).size,
    [dexFound, getCapturedSpecies]
  );

  function handleLogout() {
    setConfirmLogout(true);
  }

  function doLogout() {
    setConfirmLogout(false);
    logout();
    router.push('/');
  }

  function handleToggleSfx() {
    const newMuted = toggleSfxMuted();
    setSfxMuted(newMuted);
  }

  function handleToggleMusic() {
    const newMuted = toggleMusicMuted();
    setMusicMutedState(newMuted);
  }

  if (!mounted || !trainer) return <>{children}</>;

  if (tabBlocked) return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 99999,
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      gap: 12, background: 'var(--bg)',
    }}>
      <div style={{ fontSize: 32 }}>🔒</div>
      <div className="display" style={{ fontSize: 20 }}>Pokénclos est déjà ouvert dans un autre onglet</div>
    </div>
  );

  return (
    <div className="app-shell">
      <header style={{
        display: 'flex', alignItems: 'center', gap: 14, padding: '12px 22px',
        borderBottom: '1px solid var(--line)', background: 'var(--panel)', flexShrink: 0,
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8, background: 'var(--ink)', color: 'var(--bg)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, fontFamily: 'var(--font-display)',
          }}>P</div>
          <div className="display" style={{ fontSize: 16 }}>Pokénclos</div>
          {/* Hidden on mobile — too cramped */}
          <span className="pill hide-mobile" style={{ marginLeft: 6 }}>idle · sans combat</span>
        </div>

        {/* Nav desktop (hidden on mobile — replaced by bottom bar) */}
        <nav className="hide-mobile" style={{ marginLeft: 24, display: 'flex', gap: 2 }}>
          {NAV.map(n => {
            const active = pathname.startsWith(n.href);
            const badge = n.href === '/journal' ? journalPending : 0;
            return (
              <Link key={n.href} href={n.href} className="btn ghost" style={{
                padding: '7px 12px', fontWeight: 500,
                background: active ? 'var(--line)' : 'transparent',
                position: 'relative',
              }}>
                <span style={{ marginRight: 4 }}>{n.icon}</span>{n.label}
                {badge > 0 && (
                  <span style={{
                    position: 'absolute', top: -4, right: -4,
                    minWidth: 14, height: 14, borderRadius: 7, padding: '0 3px',
                    background: 'var(--accent)', color: '#fff',
                    fontSize: 9, fontWeight: 700,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    pointerEvents: 'none',
                  }}>{badge}</span>
                )}
              </Link>
            );
          })}
        </nav>

        <div style={{ flex: 1 }} />

        {/* Stats */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--ink2)', fontSize: 13 }}>
          {/* Pokédex count — visible on all sizes */}
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <PokedexIcon size={20} />
            <b className="tab-num" style={{ color: 'var(--ink)' }}>{dexCount}</b>
            <span className="hide-mobile" style={{ color: 'var(--ink3)' }}>/151</span>
          </span>
          {/* Balls — hidden on mobile */}
          <span className="hide-mobile" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            {inventory.balls.map(b => (
              <span key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 2, opacity: b.count === 0 ? 0.3 : 1, transition: 'opacity .2s' }}>
                <BallIcon color={b.color} size={14} />
                <b className="tab-num" style={{ color: 'var(--ink)', fontSize: 11 }}>{b.count}</b>
              </span>
            ))}
          </span>
          {/* Tech points — hidden on mobile */}
          <span className="hide-mobile" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span>✦</span>
            <b className="tab-num" style={{ color: 'var(--ink)' }}>{techPoints}</b>
            <span style={{ color: 'var(--ink3)' }}>pts</span>
          </span>
          {/* Contrôles audio — hidden on mobile */}
          <span className="hide-mobile" style={{ display: 'flex', gap: 4 }}>
            <button
              className="btn ghost"
              onClick={handleToggleMusic}
              title={musicMuted ? 'Activer la musique' : 'Désactiver la musique'}
              style={{ padding: '4px 7px', fontSize: 13, opacity: musicMuted ? 0.45 : 1 }}>
              🎵
            </button>
            <button
              className="btn ghost"
              onClick={handleToggleSfx}
              title={sfxMuted ? 'Activer les sons' : 'Désactiver les sons'}
              style={{ padding: '4px 7px', fontSize: 13, opacity: sfxMuted ? 0.45 : 1 }}>
              {sfxMuted ? '🔇' : '🔊'}
            </button>
          </span>
        </div>

        {/* Trainer */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          paddingLeft: 14, borderLeft: '1px solid var(--line)',
        }}>
          <PokeSprite id={trainer.starter} size={28} />
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1 }}>{trainer.name}</div>
            <div style={{ fontSize: 11, color: 'var(--ink3)' }}>Niv. {trainer.level} · Dresseur</div>
            {/* XP bar & text — hidden on mobile */}
            <div className="hide-mobile" style={{ height: 3, background: 'var(--line2)', borderRadius: 4, marginTop: 3, width: 72, overflow: 'hidden' }}>
              <div style={{
                height: '100%', borderRadius: 4, background: 'var(--accent)',
                width: `${Math.min(100, Math.round((trainer.xp / xpToNextLevel(trainer.level)) * 100))}%`,
                transition: 'width .4s',
              }} />
            </div>
            <div className="hide-mobile" style={{ fontSize: 10, color: 'var(--ink3)', marginTop: 2 }}>
              {xpToNextLevel(trainer.level) - trainer.xp} XP → niv. {trainer.level + 1}
            </div>
          </div>
          <button className="btn ghost" style={{ padding: '5px 8px', marginLeft: 6 }}
            onClick={handleLogout} title="Se déconnecter">↩</button>
        </div>
      </header>

      <main className="app-main scrolly">
        {children}
      </main>

      {/* Mobile bottom navigation bar */}
      <nav className="app-nav-mobile" aria-label="Navigation">
        {NAV.map(n => {
          const active = pathname.startsWith(n.href);
          const badge = n.href === '/journal' ? journalPending : 0;
          return (
            <Link key={n.href} href={n.href} style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              justifyContent: 'center', flex: 1, gap: 2, paddingTop: 6,
              color: active ? 'var(--accent)' : 'var(--ink3)',
              textDecoration: 'none', position: 'relative',
              fontSize: 10, fontWeight: active ? 600 : 500,
              borderTop: `2px solid ${active ? 'var(--accent)' : 'transparent'}`,
            }}>
              <span style={{ fontSize: 20, lineHeight: 1 }}>{n.icon}</span>
              <span>{n.label}</span>
              {badge > 0 && (
                <span style={{
                  position: 'absolute', top: 3, left: '50%', marginLeft: 4,
                  minWidth: 14, height: 14, borderRadius: 7, padding: '0 3px',
                  background: 'var(--accent)', color: '#fff',
                  fontSize: 9, fontWeight: 700,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>{badge}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {levelUpMsg && (
        <div className="fadein" style={{
          position: 'fixed', bottom: 'calc(32px + var(--nav-h))', right: 32, zIndex: 999,
          background: 'var(--accent)', color: '#fff',
          padding: '12px 20px', borderRadius: 14,
          fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700,
          boxShadow: '0 4px 24px rgba(0,0,0,.2)',
        }}>
          {levelUpMsg} · +1 pt tech
        </div>
      )}

      {/* Loader de navigation entre pages */}
      {navigating && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9998,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(247,245,240,0.72)', backdropFilter: 'blur(3px)',
          pointerEvents: 'auto',
        }}>
          <div style={{
            background: 'var(--panel)', border: '1px solid var(--line2)',
            borderRadius: 999, padding: '10px 20px',
            display: 'flex', alignItems: 'center', gap: 10,
            boxShadow: '0 4px 24px rgba(0,0,0,.15)',
            fontSize: 13, color: 'var(--ink2)', whiteSpace: 'nowrap',
          }}>
            <PokeballSpinnerEl size={20} />
            <span>Chargement…</span>
          </div>
        </div>
      )}

      {/* Indicateur de lag — overlay plein écran bloquant */}
      <div ref={lagRef} style={{
        position: 'fixed', inset: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(247,245,240,0.65)', backdropFilter: 'blur(3px)',
        opacity: 0, transition: 'opacity 0.2s',
        zIndex: 10000, pointerEvents: 'none',
      }}>
        <div style={{
          background: 'var(--panel)', border: '1px solid var(--line2)',
          borderRadius: 999, padding: '10px 20px',
          display: 'flex', alignItems: 'center', gap: 10,
          boxShadow: '0 4px 24px rgba(0,0,0,.15)',
          fontSize: 13, color: 'var(--ink2)', whiteSpace: 'nowrap',
        }}>
          <PokeballSpinnerEl size={20} />
          <span>Chargement…</span>
        </div>
      </div>

      {/* Notification toasts (quête/succès prêts) */}
      {notifToasts.length > 0 && (
        <div className="toast-stack" style={{
          bottom: levelUpMsg ? 'calc(152px + var(--nav-h))' : 'calc(88px + var(--nav-h))',
          zIndex: 997,
        }}>
          {notifToasts.map(t => (
            <div key={t.id} className="toast-show" style={{
              background: 'var(--accent)', color: '#fff',
              padding: '8px 14px', borderRadius: 12,
              boxShadow: '0 2px 16px rgba(0,0,0,.15)',
              fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap',
            }}>
              {t.text}
            </div>
          ))}
        </div>
      )}

      {/* Modal de confirmation déconnexion */}
      {confirmLogout && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 20000,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(28,26,22,0.45)', backdropFilter: 'blur(4px)',
        }}>
          <div className="card fadein" style={{ padding: 28, width: 'min(380px, 90vw)', textAlign: 'center' }}>
            <div style={{ fontSize: 28, marginBottom: 10 }}>↩</div>
            <div className="display" style={{ fontSize: 18, marginBottom: 8 }}>Se déconnecter ?</div>
            <p style={{ color: 'var(--ink2)', fontSize: 14, margin: '0 0 20px' }}>
              Ta progression est sauvegardée. Tu pourras reprendre ta partie à la prochaine connexion.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button className="btn ghost" onClick={() => setConfirmLogout(false)}>Annuler</button>
              <button className="btn accent" onClick={doLogout}>Se déconnecter</button>
            </div>
          </div>
        </div>
      )}

      {/* Resource drop toasts */}
      {dropToasts.filter(t => Date.now() < t.expiresAt).length > 0 && (
        <div className="toast-stack" style={{
          bottom: levelUpMsg ? 'calc(96px + var(--nav-h))' : 'calc(32px + var(--nav-h))',
          zIndex: 998,
        }}>
          {dropToasts.filter(t => Date.now() < t.expiresAt).map(t => (
            <div key={t.id} className="toast-show" style={{
              background: 'var(--panel)', color: 'var(--ink)',
              padding: '7px 12px', borderRadius: 12,
              border: '1px solid var(--line2)',
              boxShadow: '0 2px 16px rgba(0,0,0,.1)',
              display: 'flex', alignItems: 'center', gap: 8, fontSize: 13,
              whiteSpace: 'nowrap',
            }}>
              {t.pokemonId
                ? <PokeSprite id={t.pokemonId} size={32} />
                : <span style={{ fontSize: 16 }}>{t.icon}</span>}
              <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
                {t.pokeName === 'Élevage'
                  ? <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><FenceIcon size={13} /><b>+{t.qty}</b> {t.name}</span>
                  : <span><b>{t.icon} +{t.qty}</b> {t.name}</span>}
                {t.pokeName && <span style={{ color: 'var(--ink3)', fontSize: 11 }}>· {t.pokeName}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
