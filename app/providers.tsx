'use client';

import { GameProvider } from '@/lib/game-context';
import { QuestProvider } from '@/lib/quests/quest-context';
import { AchievementProvider } from '@/lib/achievements/achievement-context';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <GameProvider>
      <QuestProvider>
        <AchievementProvider>
          {children}
        </AchievementProvider>
      </QuestProvider>
    </GameProvider>
  );
}
