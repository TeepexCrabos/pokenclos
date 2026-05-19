// Ambient music player — fichiers WAV dans public/music/ambient/

const TARGET_VOLUME = 0.22;
const FADE_STEPS = 20;
const FADE_INTERVAL_MS = 50;

let _audio: HTMLAudioElement | null = null;
let _currentTrack: string | null = null;
let _muted = false;
let _fadeTimer: ReturnType<typeof setInterval> | null = null;

if (typeof window !== 'undefined') {
  _muted = localStorage.getItem('pk:musicMuted') === 'true';
}

export function isMusicMuted(): boolean { return _muted; }

export function setMusicMuted(v: boolean): void {
  _muted = v;
  if (typeof window !== 'undefined') localStorage.setItem('pk:musicMuted', String(v));
  if (_audio) _audio.volume = v ? 0 : TARGET_VOLUME;
}

export function toggleMusicMuted(): boolean {
  setMusicMuted(!_muted);
  return _muted;
}

function clearFade() {
  if (_fadeTimer) { clearInterval(_fadeTimer); _fadeTimer = null; }
}

function fadeOut(cb: () => void) {
  if (!_audio) { cb(); return; }
  const audio = _audio;
  const step = audio.volume / FADE_STEPS;
  clearFade();
  _fadeTimer = setInterval(() => {
    if (audio.volume <= step) {
      audio.volume = 0;
      audio.pause();
      clearFade();
      cb();
    } else {
      audio.volume = Math.max(0, audio.volume - step);
    }
  }, FADE_INTERVAL_MS);
}

function fadeIn() {
  if (!_audio || _muted) return;
  const audio = _audio;
  audio.volume = 0;
  clearFade();
  const step = TARGET_VOLUME / FADE_STEPS;
  _fadeTimer = setInterval(() => {
    if (audio.volume + step >= TARGET_VOLUME) {
      audio.volume = TARGET_VOLUME;
      clearFade();
    } else {
      audio.volume = audio.volume + step;
    }
  }, FADE_INTERVAL_MS);
}

const TRACK_FILES: Record<string, string> = {
  hub:             'menu',
  biomes_hub:      'menu',
  biome_forest:    'forest',
  biome_prairie:   'prairie',
  biome_meadow:    'prairie',
  biome_swamp:     'swamp',
  biome_cave:      'cave',
  biome_shore:     'coast',
  biome_coast:     'coast',
  biome_mountain:  'snow',
  biome_volcano:   'volcano',
  biome_ruins:     'desert',
  elevage:         'elevage',
  craft:           'craft',
  tech:            'tech',
};

export function playTrack(trackId: string): void {
  if (typeof window === 'undefined') return;
  if (trackId === _currentTrack && _audio && !_audio.paused) return;

  const file = TRACK_FILES[trackId] ?? 'menu';
  fadeOut(() => {
    _currentTrack = trackId;
    _audio = new Audio(`/music/ambient/${file}.wav`);
    _audio.loop = true;
    _audio.volume = 0;
    _audio.play().then(() => fadeIn()).catch(() => {});
  });
}

export function stopMusic(): void {
  fadeOut(() => { _audio = null; _currentTrack = null; });
}

export function getTrackForPath(pathname: string): string {
  if (pathname === '/' || pathname === '') return 'hub';
  if (pathname.startsWith('/biomes/')) {
    const parts = pathname.split('/');
    const slug = parts[2];
    if (slug && slug !== 'capture') return `biome_${slug}`;
    if (slug === 'capture') {
      const biomeSlug = parts[1] === 'biomes' ? parts[2] : null;
      return biomeSlug ? `biome_${biomeSlug}` : 'biomes_hub';
    }
    return 'biomes_hub';
  }
  if (pathname === '/biomes') return 'biomes_hub';
  if (pathname.startsWith('/elevage')) return 'elevage';
  if (pathname.startsWith('/craft')) return 'craft';
  if (pathname.startsWith('/tech')) return 'tech';
  return 'hub';
}
