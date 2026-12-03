import { createContext, useContext, useSyncExternalStore } from 'react';
import type { Game } from '../game/game';

export const GameContext = createContext<Game | null>(null);

/** Oyunu döndürür ve oyun durumu değiştiğinde (≈5 Hz) bileşeni yeniden çizer. */
export function useGame(): Game {
  const game = useContext(GameContext)!;
  useSyncExternalStore(game.subscribe, game.getVersion);
  return game;
}
