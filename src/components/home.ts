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
          <span class="hero__eyebrow">arcade &bull; browser games</span>
          <h1 class="hero__title">
            Jogue direto no<br><span class="hero__title-accent">navegador.</span>
          </h1>
          <p class="hero__subtitle">
            Mini-jogos arcade feitos para voce jogar agora. Sem download, sem cadastro, sem espera.
          </p>
        </section>

        <p class="section-label">jogos disponiveis</p>
        <div class="game-grid">
          ${games.map(game => `
            <div class="game-card" data-game-id="${game.id}">
              <div class="game-card__top">
                <div class="game-card__icon">${game.icon}</div>
                <span class="game-card__tag game-card__tag--${game.difficulty}">${getDifficultyLabel(game.difficulty)}</span>
              </div>
              <h3 class="game-card__title">${game.name}</h3>
              <p class="game-card__description">${game.description}</p>
              <span class="game-card__arrow">&rarr;</span>
            </div>
          `).join('')}
          ${games.length === 0 ? `
            <div class="empty-state">
              <p class="empty-state__icon">&#128302;</p>
              <p class="empty-state__text">Nenhum jogo registrado ainda. Os jogos serao adicionados em breve!</p>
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
