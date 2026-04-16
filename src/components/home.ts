import { getGames } from '../games/registry';
import { navigate } from '../router';

function getDifficultyLabel(diff: string): string {
  const map: Record<string, string> = {
    easy: 'Facil',
    medium: 'Medio',
    hard: 'Dificil',
  };
  return map[diff] || diff;
}

export function renderHome(container: HTMLElement): void {
  const games = getGames();

  container.innerHTML = `
    <div class="main-content">
      <div class="container">
        <section class="hero">
          <h1 class="hero__title">MiniPlay Arcade</h1>
          <p class="hero__subtitle">Escolha um dos mini-jogos abaixo e divirta-se!</p>
        </section>
        <div class="game-grid">
          ${games.map(game => `
            <div class="game-card" data-game-id="${game.id}">
              <div class="game-card__icon">${game.icon}</div>
              <h3 class="game-card__title">${game.name}</h3>
              <p class="game-card__description">${game.description}</p>
              <span class="game-card__tag">${getDifficultyLabel(game.difficulty)}</span>
            </div>
          `).join('')}
          ${games.length === 0 ? `
            <div style="grid-column: 1 / -1; text-align: center; padding: var(--space-16) 0; color: var(--color-text-muted);">
              <p style="font-size: var(--text-2xl); margin-bottom: var(--space-4);">&#128302;</p>
              <p>Nenhum jogo registrado ainda. Os jogos serao adicionados em breve!</p>
            </div>
          ` : ''}
        </div>
      </div>
    </div>
  `;

  // click handlers for game cards
  container.querySelectorAll('.game-card').forEach(card => {
    card.addEventListener('click', () => {
      const id = (card as HTMLElement).dataset.gameId;
      if (id) navigate(`/game/${id}`);
    });
  });
}
