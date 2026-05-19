'use client';

/**
 * useAuthGuard — Redirige vers "/" si aucun dresseur n'est connecté.
 * À appeler en haut de chaque page protégée (elevage, biomes, craft, tech, journal).
 *
 * Retourne le trainer (jamais null dans une page qui a passé le guard).
 *
 * Usage :
 *   export default function MaPage() {
 *     useAuthGuard();
 *     const { elevage } = useGame();
 *     ...
 *   }
 */
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useGame } from '@/lib/game-context';

export function useAuthGuard() {
  const { trainer } = useGame();
  const router = useRouter();
  useEffect(() => {
    if (trainer === null) router.replace('/');
  }, [trainer, router]);
  return trainer;
}
