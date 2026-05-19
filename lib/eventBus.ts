/**
 * eventBus.ts — Bus d'événements inter-contextes
 *
 * Problème : GameProvider (game-context) doit notifier QuestProvider et
 * AchievementProvider d'événements (capture, vente, level-up…) sans créer
 * de dépendances circulaires entre les contextes React.
 *
 * Solution : un bus singleton module-level. GameProvider émet des événements,
 * QuestProvider et AchievementProvider s'y abonnent.
 *
 * Usage :
 *   // Émettre :
 *   eventBus.emit({ type: 'pokemon_captured', pokemonId: 25, ... })
 *
 *   // S'abonner (dans un useEffect) :
 *   const unsub = eventBus.on(event => { if (event.type === 'pokemon_captured') ... });
 *   return () => unsub(); // cleanup obligatoire pour éviter les memory leaks
 *
 * Les types d'événements sont définis dans lib/quests/types.ts (type GameEvent).
 */
import type { GameEvent } from './quests/types';

type Listener = (event: GameEvent) => void;
const _listeners = new Set<Listener>();

export const eventBus = {
  on(fn: Listener): () => void {
    _listeners.add(fn);
    return () => _listeners.delete(fn); // retourne une fonction de cleanup
  },
  emit(event: GameEvent): void {
    _listeners.forEach(fn => fn(event));
  },
};
