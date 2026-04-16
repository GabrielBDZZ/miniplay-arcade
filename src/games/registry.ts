import type { GameModule } from './types';

const games: GameModule[] = [];

export function registerGame(game: GameModule): void {
  if (!games.find(g => g.id === game.id)) {
    games.push(game);
  }
}

export function getGames(): GameModule[] {
  return [...games];
}

export function getGameById(id: string): GameModule | undefined {
  return games.find(g => g.id === id);
}
