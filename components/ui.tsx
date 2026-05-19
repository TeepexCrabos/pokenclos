/**
 * ui.tsx — Composants atomiques réutilisables
 *
 * Composants disponibles :
 *  - PokeSprite  : affiche le sprite officiel d'un Pokémon (avec fallback)
 *  - TypeChip    : badge coloré pour un type (ex: Feu, Eau…)
 *  - WeatherIcon : icône météo
 *  - TimeIcon    : soleil/lune selon l'heure
 *  - Gauge       : barre de progression colorée (ok/warn/crit)
 *  - BallIcon    : icône de Pokéball colorable
 */
'use client';

import { useState, useEffect } from 'react';
import { sprite, spriteShiny, spriteHome, TYPE_COLORS, TYPE_FR } from '@/lib/data';

// Affiche le sprite officiel depuis PokéAPI GitHub raw CDN.
// Si l'image est introuvable (404), bascule automatiquement sur le sprite "Home".
// silhouette=true rend le sprite tout noir (Pokémon non encore capturé dans le Pokédex).
// shiny=true affiche la forme shiny (forme rare, 5% de chance à l'éclosion avec EL-4).
export function PokeSprite({
  id, size = 120, silhouette = false, shiny = false, style,
}: {
  id: number; size?: number; silhouette?: boolean; shiny?: boolean; style?: React.CSSProperties;
}) {
  const base = shiny ? spriteShiny(id) : sprite(id);
  const [src, setSrc] = useState(base);
  // Resynchronise quand l'ID ou le mode shiny change (ex: navigation entre Pokémon)
  useEffect(() => { setSrc(shiny ? spriteShiny(id) : sprite(id)); }, [id, shiny]);
  return (
    <img
      src={src}
      onError={() => setSrc(spriteHome(id))} // fallback si official-artwork est absent
      alt=""
      width={size}
      height={size}
      className={silhouette ? 'silhouette' : ''}
      style={{ display: 'block', imageRendering: 'auto', userSelect: 'none', ...style }}
      draggable={false}
    />
  );
}

export function TypeChip({ t }: { t: string }) {
  return (
    <span className="typeChip" style={{ background: TYPE_COLORS[t] ?? '#9b9684' }}>
      {TYPE_FR[t] ?? t}
    </span>
  );
}

export function WeatherIcon({ w, size = 14 }: { w: string; size?: number }) {
  const map: Record<string, string> = { sun: '☀', moon: '☾', rain: '☂', mist: '≋', storm: '⚡' };
  return <span style={{ fontSize: size, lineHeight: 1 }}>{map[w] ?? '·'}</span>;
}

export function TimeIcon({ hour, size = 14 }: { hour: number; size?: number }) {
  const day = hour >= 6 && hour < 19;
  return <span style={{ fontSize: size, lineHeight: 1 }}>{day ? '☀' : '☾'}</span>;
}

export function Gauge({ value, kind }: { value: number; kind?: string }) {
  const k = kind ?? (value < 0.25 ? 'crit' : value < 0.5 ? 'warn' : 'ok');
  return (
    <div className={`gauge ${k}`}>
      <i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

export function BallIcon({ color = '#c45a4a', size = 26 }: { color?: string; size?: number }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: `linear-gradient(180deg, ${color} 0 50%, #fff 50% 100%)`,
      border: '1.5px solid var(--ink)', position: 'relative',
    }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 'calc(50% - 1px)', height: 1.5, background: 'var(--ink)' }} />
      <div style={{
        position: 'absolute', left: '50%', top: '50%',
        transform: 'translate(-50%,-50%)',
        width: size * 0.32, height: size * 0.32,
        borderRadius: '50%', background: '#fff', border: '1.5px solid var(--ink)',
      }} />
    </div>
  );
}
