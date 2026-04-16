import './styles/tokens.css';
import './styles/reset.css';
import './styles/components.css';

import { addRoute, initRouter } from './router';
import { renderNavbar, updateActiveNav } from './components/navbar';
import { renderHome } from './components/home';
import { renderGamePage, destroyCurrentGame } from './components/game-page';
import { setSEOHome } from './seo';

// -- Game imports (agents will add their games here) --
import './games/tic-tac-toe';
import './games/memory-game';
import './games/snake';
import './games/whack-a-mole';
import './games/2048';

const app = document.getElementById('app')!;

// Render the shell
app.innerHTML = renderNavbar() + '<div id="page"></div>';

const page = document.getElementById('page')!;

// Define routes
addRoute('/', () => {
  destroyCurrentGame();
  renderHome(page);
  updateActiveNav();
  setSEOHome();
});

addRoute('/game/:id', (params) => {
  destroyCurrentGame();
  renderGamePage(page, params.id);
  updateActiveNav();
});

// Start
initRouter();
