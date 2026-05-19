'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useGame } from '@/lib/game-context';
import { PokeSprite, TypeChip } from '@/components/ui';
import { STARTER_POOL, getPokemon } from '@/lib/data';
import { playTrack } from '@/lib/music';

// ── Page principale ──────────────────────────────────────────────────
export default function Home() {
  const { trainer, welcomedBack, login, dismissWelcome, resetGame, dailyRewardInfo, dismissDailyReward } = useGame();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    playTrack('hub');
    ['/biomes', '/elevage', '/craft', '/tech', '/journal'].forEach(r => router.prefetch(r));
  }, [router]);

  if (!mounted) return null;

  if (trainer && welcomedBack) {
    return (
      <WelcomeBack
        trainer={trainer}
        dailyReward={dailyRewardInfo}
        onResume={() => { dismissDailyReward(); dismissWelcome(); router.push('/biomes'); }}
        onReset={() => resetGame()}
      />
    );
  }

  // trainer existe mais welcomedBack=false → transition après "Reprendre" ou nouvelle session
  if (trainer) return null;

  return <LoginScreen onLogin={(profile) => { login(profile); router.push('/biomes'); }} />;
}

// ── Écran de connexion ───────────────────────────────────────────────
function LoginScreen({ onLogin }: { onLogin: (p: { name: string; starter: number }) => void }) {
  const [name, setName] = useState('');
  const [choices, setChoices] = useState(() => STARTER_POOL.slice(0, 3).map(id => getPokemon(id)));
  const [picked, setPicked] = useState(choices[0].id);

  useEffect(() => {
    const pool = [...STARTER_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
    const newChoices = pool.map(id => getPokemon(id));
    setChoices(newChoices);
    setPicked(newChoices[0].id);
  }, []);

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '60px 24px', background: 'var(--bg)',
    }}>
      <div style={{ width: 'min(620px, 100%)', textAlign: 'center' }}>
        <div className="display" style={{ fontSize: 14, color: 'var(--ink3)', letterSpacing: '.18em', textTransform: 'uppercase' }}>
          Pokénclos
        </div>
        <h1 className="display" style={{ fontSize: 40, margin: '8px 0 6px', lineHeight: 1.05 }}>
          Bienvenue, dresseur.
        </h1>
        <p style={{ color: 'var(--ink2)', fontSize: 15, margin: '0 0 28px' }}>
          Capturez les. Élevez les. Aucun combat — tout est dans la patience.
        </p>

        <div className="card" style={{ padding: 28, textAlign: 'left' }}>
          <div className="label" style={{ marginBottom: 6 }}>Nom du dresseur</div>
          <input
            className="input"
            placeholder="Ex. Erika"
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && name.trim() && onLogin({ name: name.trim(), starter: picked })}
          />

          <div className="label" style={{ margin: '22px 0 10px' }}>Choisissez votre Pokémon de départ</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12 }}>
            {choices.map(c => {
              const sel = picked === c.id;
              return (
                <button key={c.id}
                  onClick={() => setPicked(c.id)}
                  className="card card-hover"
                  style={{
                    padding: 14, border: `2px solid ${sel ? 'var(--ink)' : 'var(--line)'}`,
                    background: sel ? 'var(--bg)' : 'var(--panel)', cursor: 'pointer', textAlign: 'center',
                    transition: 'border-color .15s, background .15s, transform .14s, box-shadow .14s',
                  }}>
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <PokeSprite id={c.id} size={96} />
                  </div>
                  <div className="display" style={{ fontSize: 18, marginTop: 4 }}>{c.name}</div>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 5, marginTop: 6 }}>
                    {c.types.map(t => <TypeChip key={t} t={t} />)}
                  </div>
                </button>
              );
            })}
          </div>

          <button className="btn primary"
            disabled={!name.trim()}
            onClick={() => onLogin({ name: name.trim(), starter: picked })}
            style={{ marginTop: 22, width: '100%', padding: '13px 16px', fontSize: 15 }}>
            Commencer l&apos;aventure →
          </button>
        </div>

        <div style={{ color: 'var(--ink3)', fontSize: 12, marginTop: 16 }}>
          Profil sauvegardé localement · aucun compte requis
        </div>
      </div>
    </div>
  );
}

// ── WelcomeBack ──────────────────────────────────────────────────────
type DailyReward = { streak: number; stone: number; oran: number; ball?: string; ballQty?: number } | null;

function WelcomeBack({
  trainer, dailyReward, onResume, onReset,
}: {
  trainer: { name: string; starter: number };
  dailyReward: DailyReward;
  onResume: () => void;
  onReset: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const sp = getPokemon(trainer.starter);
  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg)',
    }}>
      <div className="card fadein" style={{ padding: 36, textAlign: 'center', width: 'min(480px, 92%)' }}>
        <div className="float"><PokeSprite id={trainer.starter} size={140} style={{ margin: '0 auto' }} /></div>
        <div className="display" style={{ fontSize: 13, color: 'var(--ink3)', letterSpacing: '.16em', textTransform: 'uppercase' }}>
          Bon retour
        </div>
        <h2 className="display" style={{ fontSize: 28, margin: '4px 0 4px' }}>{trainer.name} !</h2>
        <div style={{ color: 'var(--ink2)', fontSize: 13 }}>Votre {sp.name} vous attend.</div>

        {dailyReward && (
          <div style={{
            margin: '18px 0 0', padding: '14px 18px', borderRadius: 12,
            background: 'linear-gradient(135deg, #d49a3a22, #d49a3a11)',
            border: '1px solid #d49a3a55',
          }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#d49a3a', marginBottom: 6, letterSpacing: '.08em' }}>
              🎁 RÉCOMPENSE JOUR {dailyReward.streak}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="pill" style={{ fontWeight: 600 }}>🪨 ×{dailyReward.stone}</span>
              <span className="pill" style={{ fontWeight: 600 }}>🫐 ×{dailyReward.oran}</span>
              {dailyReward.ball && (
                <span className="pill" style={{ fontWeight: 600, background: 'rgba(90,127,176,.16)', color: 'var(--blue)' }}>
                  {dailyReward.ball === 'superball' ? 'Super Ball' : 'Hyper Ball'} ×{dailyReward.ballQty}
                </span>
              )}
            </div>
          </div>
        )}

        {!confirmReset ? (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 18 }}>
            <button className="btn primary" onClick={onResume} style={{ padding: '12px 22px', whiteSpace: 'nowrap' }}>
              Reprendre →
            </button>
            <button className="btn ghost" onClick={() => setConfirmReset(true)}>Recommencer</button>
          </div>
        ) : (
          <div style={{
            marginTop: 18, padding: '16px 20px', borderRadius: 12,
            background: 'rgba(196,90,74,.08)', border: '1px solid rgba(196,90,74,.3)',
          }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--red)', marginBottom: 6 }}>
              ⚠️ Toutes tes données seront effacées
            </div>
            <p style={{ color: 'var(--ink2)', fontSize: 13, margin: '0 0 14px' }}>
              Pokémon, ressources, technologies, progression — tout sera remis à zéro. Cette action est irréversible.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
              <button className="btn ghost" onClick={() => setConfirmReset(false)}>Annuler</button>
              <button className="btn" style={{ background: 'var(--red)', color: '#fff' }} onClick={onReset}>
                Oui, tout effacer
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
