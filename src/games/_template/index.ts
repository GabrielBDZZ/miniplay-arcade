/**
 * TEMPLATE — Copy this folder to create a new game.
 *
 * Steps:
 * 1. Copy this folder and rename to your game slug (e.g. "my-game")
 * 2. Update the GameModule metadata below
 * 3. Implement init() and destroy()
 * 4. Import this file in src/main.ts
 */

import { registerGame } from '../registry';
import type { GameModule } from '../types';

let animationId: number | null = null;

const game: GameModule = {
  id: 'template',
  name: 'Template Game',
  description: 'A template for creating new games.',
  icon: '🎮',
  difficulty: 'easy',

  init(container: HTMLElement) {
    container.innerHTML = `
      <div style="text-align: center; color: var(--color-text-muted);">
        <p style="font-size: var(--text-2xl); margin-bottom: var(--space-4);">🎮</p>
        <p>Implemente seu jogo aqui!</p>
      </div>
    `;
  },

  destroy() {
    if (animationId !== null) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
  },
};

// Uncomment to register:
// registerGame(game);

export default game;
