/**
 * save-version.ts — Versioning des sauvegardes localStorage.
 * Permet de migrer automatiquement les données entre versions du jeu.
 *
 * Utilisation :
 *   Appeler runSaveMigrations() avant toute lecture du localStorage.
 *   Pour chaque breaking change de structure, incrémenter CURRENT_SAVE_VERSION
 *   et ajouter une migration dans migrations[N].
 */

export const CURRENT_SAVE_VERSION = 1;
export const SAVE_VERSION_KEY = 'pk:saveVersion';

type Migration = (data: Record<string, string | null>) => void;

/**
 * Migrations indexées par version cible.
 * Exemple pour v2 :
 *   2: (data) => {
 *     if (data['pk:trainer']) {
 *       data['pk:dresseur'] = data['pk:trainer'];
 *       delete data['pk:trainer'];
 *     }
 *   },
 */
const migrations: Record<number, Migration> = {};

function getStoredVersion(): number {
  if (typeof window === 'undefined') return CURRENT_SAVE_VERSION;
  const raw = window.localStorage.getItem(SAVE_VERSION_KEY);
  if (!raw) return 0;
  const parsed = parseInt(raw, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function runSaveMigrations(): { migrated: boolean; from: number; to: number } {
  if (typeof window === 'undefined') {
    return { migrated: false, from: CURRENT_SAVE_VERSION, to: CURRENT_SAVE_VERSION };
  }

  const stored = getStoredVersion();
  if (stored === CURRENT_SAVE_VERSION) {
    return { migrated: false, from: stored, to: stored };
  }

  // Nouvelle sauvegarde (stored = 0 et aucun trainer) → juste marquer la version
  const isEmptySave = !window.localStorage.getItem('pk:trainer');
  if (stored === 0 && isEmptySave) {
    window.localStorage.setItem(SAVE_VERSION_KEY, String(CURRENT_SAVE_VERSION));
    return { migrated: false, from: CURRENT_SAVE_VERSION, to: CURRENT_SAVE_VERSION };
  }

  // Charger toutes les clés pk:* en mémoire
  const data: Record<string, string | null> = {};
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (key && key.startsWith('pk:')) {
      data[key] = window.localStorage.getItem(key);
    }
  }

  // Appliquer les migrations dans l'ordre
  const startVersion = Math.max(stored, 1);
  for (let v = startVersion + 1; v <= CURRENT_SAVE_VERSION; v++) {
    const migration = migrations[v];
    if (migration) {
      try {
        migration(data);
        console.log(`[Pokénclos] Migration sauvegarde → v${v} OK`);
      } catch (err) {
        console.error(`[Pokénclos] Erreur migration → v${v} :`, err);
      }
    }
  }

  // Réécrire les données migrées
  for (const [key, value] of Object.entries(data)) {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  }

  window.localStorage.setItem(SAVE_VERSION_KEY, String(CURRENT_SAVE_VERSION));
  return { migrated: true, from: stored, to: CURRENT_SAVE_VERSION };
}
