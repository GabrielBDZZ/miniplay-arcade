import { getGameById } from '../games/registry';
import { navigate } from '../router';
import type { GameModule } from '../games/types';
import { setSEOGame, setSEONotFound } from '../seo';

let currentGame: GameModule | null = null;

export function renderGamePage(container: HTMLElement, gameId: string): void {
  const game = getGameById(gameId);

  if (!game) {
    setSEONotFound();
    container.innerHTML = `
      <div class="main-content">
        <div class="container" style="text-align: center; padding-top: var(--space-20);">
          <p style="font-size: var(--text-4xl); margin-bottom: var(--space-4); opacity: 0.5;">&#128533;</p>
          <h2 style="margin-bottom: var(--space-2); font-weight: var(--font-medium);">Jogo nao encontrado</h2>
          <p style="color: var(--color-text-muted); margin-bottom: var(--space-6); font-size: var(--text-sm);">O jogo que voce procura nao existe ou foi removido.</p>
          <button class="btn btn--primary" id="back-home">Voltar ao inicio</button>
        </div>
      </div>
    `;
    document.getElementById('back-home')?.addEventListener('click', () => navigate('/'));
    return;
  }

  setSEOGame(game.name, game.description);

  container.innerHTML = `
    <div class="main-content">
      <div class="game-page">
        <div class="game-page__header">
          <button class="game-page__back" id="game-back">
            &#8592; Voltar
          </button>
          <h1 class="game-page__title">${game.icon} ${game.name}</h1>
        </div>
        <div class="game-page__container" id="game-container"></div>
      </div>
    </div>
  `;

  document.getElementById('game-back')?.addEventListener('click', () => navigate('/'));

  const gameContainer = document.getElementById('game-container');
  if (gameContainer) {
    currentGame = game;
    game.init(gameContainer);
  }
}

export function destroyCurrentGame(): void {
  if (currentGame) {
    currentGame.destroy();
    currentGame = null;
  }
}
