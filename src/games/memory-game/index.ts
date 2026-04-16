import { registerGame } from '../registry';
import type { GameModule } from '../types';

/* ------------------------------------------------------------------ */
/*  State                                                              */
/* ------------------------------------------------------------------ */

interface Card {
  id: number;
  emoji: string;
  flipped: boolean;
  matched: boolean;
}

let cards: Card[] = [];
let flippedCards: Card[] = [];
let moves = 0;
let matchedPairs = 0;
let timerInterval: ReturnType<typeof setInterval> | null = null;
let elapsedSeconds = 0;
let isLocked = false; // prevents clicking while two cards are showing
let bestScore: number | null = null;
let container: HTMLElement | null = null;

const EMOJIS = ['🐶', '🐱', '🐸', '🦊', '🐻', '🐼', '🐯', '🦁'];
const TOTAL_PAIRS = EMOJIS.length; // 8 pairs = 16 cards (4x4 grid)

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function createDeck(): Card[] {
  const pairs = [...EMOJIS, ...EMOJIS];
  return shuffle(pairs).map((emoji, i) => ({
    id: i,
    emoji,
    flipped: false,
    matched: false,
  }));
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/* ------------------------------------------------------------------ */
/*  Timer                                                              */
/* ------------------------------------------------------------------ */

function startTimer() {
  if (timerInterval) return;
  timerInterval = setInterval(() => {
    elapsedSeconds++;
    updateTimerDisplay();
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function updateTimerDisplay() {
  const el = container?.querySelector('#mg-timer');
  if (el) el.textContent = formatTime(elapsedSeconds);
}

function updateMovesDisplay() {
  const el = container?.querySelector('#mg-moves');
  if (el) el.textContent = String(moves);
}

function updateBestDisplay() {
  const el = container?.querySelector('#mg-best');
  if (el) el.textContent = bestScore !== null ? String(bestScore) : '--';
}

/* ------------------------------------------------------------------ */
/*  Card interactions                                                  */
/* ------------------------------------------------------------------ */

function flipCard(card: Card) {
  if (isLocked || card.flipped || card.matched) return;

  // Start timer on very first flip
  if (moves === 0 && flippedCards.length === 0) startTimer();

  card.flipped = true;
  flippedCards.push(card);
  renderCard(card);

  if (flippedCards.length === 2) {
    moves++;
    updateMovesDisplay();
    checkMatch();
  }
}

function checkMatch() {
  const [a, b] = flippedCards;
  if (a.emoji === b.emoji) {
    // Match!
    a.matched = true;
    b.matched = true;
    matchedPairs++;
    flippedCards = [];

    // Add glow animation
    const elA = container?.querySelector(`[data-card-id="${a.id}"]`);
    const elB = container?.querySelector(`[data-card-id="${b.id}"]`);
    elA?.classList.add('mg-matched');
    elB?.classList.add('mg-matched');

    if (matchedPairs === TOTAL_PAIRS) {
      stopTimer();
      setTimeout(showVictory, 600);
    }
  } else {
    // No match — flip back
    isLocked = true;
    setTimeout(() => {
      a.flipped = false;
      b.flipped = false;
      renderCard(a);
      renderCard(b);
      flippedCards = [];
      isLocked = false;
    }, 1000);
  }
}

/* ------------------------------------------------------------------ */
/*  Rendering                                                          */
/* ------------------------------------------------------------------ */

function renderCard(card: Card) {
  const el = container?.querySelector(`[data-card-id="${card.id}"]`) as HTMLElement | null;
  if (!el) return;

  if (card.flipped || card.matched) {
    el.classList.add('mg-flipped');
  } else {
    el.classList.remove('mg-flipped');
  }
}

function buildGrid(): string {
  return cards
    .map(
      (card) => `
      <div class="mg-card-wrapper" data-card-id="${card.id}">
        <div class="mg-card-inner">
          <div class="mg-card-front">
            <span class="mg-card-emoji">${card.emoji}</span>
          </div>
          <div class="mg-card-back">
            <span class="mg-card-back-pattern">?</span>
          </div>
        </div>
      </div>`,
    )
    .join('');
}

function showVictory() {
  if (bestScore === null || moves < bestScore) {
    bestScore = moves;
    updateBestDisplay();
  }

  const overlay = container?.querySelector('#mg-victory') as HTMLElement | null;
  if (!overlay) return;

  const statsEl = overlay.querySelector('#mg-victory-stats');
  if (statsEl) {
    statsEl.innerHTML = `
      <p>Movimentos: <strong>${moves}</strong></p>
      <p>Tempo: <strong>${formatTime(elapsedSeconds)}</strong></p>
      ${bestScore !== null ? `<p>Melhor pontuacao: <strong>${bestScore} movimentos</strong></p>` : ''}
    `;
  }
  overlay.classList.add('mg-show');
}

function hideVictory() {
  const overlay = container?.querySelector('#mg-victory') as HTMLElement | null;
  overlay?.classList.remove('mg-show');
}

/* ------------------------------------------------------------------ */
/*  New game                                                           */
/* ------------------------------------------------------------------ */

function newGame() {
  stopTimer();
  hideVictory();

  cards = createDeck();
  flippedCards = [];
  moves = 0;
  matchedPairs = 0;
  elapsedSeconds = 0;
  isLocked = false;

  const grid = container?.querySelector('#mg-grid');
  if (grid) grid.innerHTML = buildGrid();

  updateMovesDisplay();
  updateTimerDisplay();
  updateBestDisplay();
}

/* ------------------------------------------------------------------ */
/*  Event delegation                                                   */
/* ------------------------------------------------------------------ */

function handleClick(e: Event) {
  const target = e.target as HTMLElement;

  // New game button
  if (target.closest('#mg-new-game') || target.closest('#mg-victory-replay')) {
    newGame();
    return;
  }

  // Card click
  const cardEl = target.closest('.mg-card-wrapper') as HTMLElement | null;
  if (cardEl) {
    const id = Number(cardEl.dataset.cardId);
    const card = cards.find((c) => c.id === id);
    if (card) flipCard(card);
  }
}

/* ------------------------------------------------------------------ */
/*  Styles                                                             */
/* ------------------------------------------------------------------ */

const STYLES = `
/* ----- Memory Game Scoped Styles ----- */
.mg-root {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-6, 1.5rem);
  padding: var(--space-4, 1rem);
  font-family: var(--font-ui, sans-serif);
  color: var(--color-text, #e2e8f0);
  width: 100%;
  max-width: 520px;
  margin: 0 auto;
  user-select: none;
}

/* ---- Header / stats bar ---- */
.mg-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  flex-wrap: wrap;
  gap: var(--space-3, 0.75rem);
}

.mg-title {
  font-size: 1.5rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.mg-stats {
  display: flex;
  gap: var(--space-4, 1rem);
  font-family: var(--font-mono, monospace);
  font-size: 0.9rem;
}

.mg-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  background: var(--color-bg-secondary, #1e293b);
  padding: var(--space-2, 0.5rem) var(--space-3, 0.75rem);
  border-radius: var(--radius-md, 8px);
  border: 1px solid var(--color-border, #334155);
  min-width: 72px;
}

.mg-stat-label {
  font-size: 0.65rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-muted, #94a3b8);
  margin-bottom: 2px;
}

.mg-stat-value {
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--color-primary-light, #7dd3fc);
}

/* ---- New game button ---- */
.mg-btn {
  background: var(--color-primary, #0ea5e9);
  color: #fff;
  border: none;
  padding: var(--space-2, 0.5rem) var(--space-4, 1rem);
  border-radius: var(--radius-md, 8px);
  font-family: var(--font-ui, sans-serif);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s, transform 0.1s, box-shadow 0.2s;
  letter-spacing: 0.02em;
}
.mg-btn:hover {
  background: var(--color-primary-light, #38bdf8);
  box-shadow: var(--shadow-glow-primary, 0 0 12px rgba(14,165,233,0.4));
  transform: translateY(-1px);
}
.mg-btn:active {
  transform: translateY(0);
}

/* ---- Grid ---- */
.mg-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-3, 0.75rem);
  width: 100%;
  perspective: 800px;
}

/* ---- Card ---- */
.mg-card-wrapper {
  aspect-ratio: 1;
  cursor: pointer;
  perspective: 600px;
}

.mg-card-inner {
  position: relative;
  width: 100%;
  height: 100%;
  transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1);
  transform-style: preserve-3d;
}

.mg-card-wrapper.mg-flipped .mg-card-inner {
  transform: rotateY(180deg);
}

.mg-card-front,
.mg-card-back {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  border-radius: var(--radius-lg, 12px);
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid var(--color-border, #334155);
  transition: border-color 0.3s, box-shadow 0.3s;
}

/* Front = emoji side (initially hidden, shown when flipped) */
.mg-card-front {
  transform: rotateY(180deg);
  background: var(--color-bg-card, #1e293b);
}

.mg-card-emoji {
  font-size: 2.2rem;
  line-height: 1;
  filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));
}

/* Back = hidden side (shown initially) */
.mg-card-back {
  background: linear-gradient(135deg, var(--color-primary, #0ea5e9) 0%, var(--color-secondary, #8b5cf6) 100%);
  box-shadow: inset 0 0 20px rgba(0,0,0,0.15);
}

.mg-card-back-pattern {
  font-size: 1.8rem;
  color: rgba(255,255,255,0.35);
  font-weight: 700;
  text-shadow: 0 1px 3px rgba(0,0,0,0.2);
}

/* Hover on un-flipped cards */
.mg-card-wrapper:not(.mg-flipped):not(.mg-matched):hover .mg-card-back {
  border-color: var(--color-primary-light, #38bdf8);
  box-shadow: var(--shadow-glow-primary, 0 0 12px rgba(14,165,233,0.4));
}

/* Matched glow */
.mg-card-wrapper.mg-matched .mg-card-front {
  border-color: var(--color-success, #22c55e);
  box-shadow: 0 0 14px rgba(34,197,94,0.45);
}

.mg-card-wrapper.mg-matched {
  cursor: default;
}

/* ---- Victory overlay ---- */
.mg-victory {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(15, 23, 42, 0.92);
  backdrop-filter: blur(6px);
  border-radius: var(--radius-lg, 12px);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.4s ease;
  z-index: 10;
  text-align: center;
  padding: var(--space-6, 1.5rem);
}

.mg-victory.mg-show {
  opacity: 1;
  pointer-events: auto;
}

.mg-victory-icon {
  font-size: 3.5rem;
  margin-bottom: var(--space-3, 0.75rem);
  animation: mg-bounce 0.6s ease;
}

.mg-victory-title {
  font-size: 1.6rem;
  font-weight: 700;
  margin-bottom: var(--space-4, 1rem);
  background: linear-gradient(90deg, var(--color-primary, #0ea5e9), var(--color-accent, #f59e0b));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.mg-victory-stats {
  display: flex;
  flex-direction: column;
  gap: var(--space-2, 0.5rem);
  font-size: 1rem;
  color: var(--color-text-muted, #94a3b8);
  margin-bottom: var(--space-6, 1.5rem);
}

.mg-victory-stats strong {
  color: var(--color-text, #e2e8f0);
}

@keyframes mg-bounce {
  0%   { transform: scale(0.3) rotate(-10deg); opacity: 0; }
  50%  { transform: scale(1.15) rotate(5deg); opacity: 1; }
  100% { transform: scale(1) rotate(0); }
}

/* ---- Responsive tweaks ---- */
@media (max-width: 420px) {
  .mg-grid {
    gap: var(--space-2, 0.5rem);
  }
  .mg-card-emoji {
    font-size: 1.6rem;
  }
  .mg-card-back-pattern {
    font-size: 1.3rem;
  }
  .mg-header {
    flex-direction: column;
    align-items: stretch;
  }
}
`;

/* ------------------------------------------------------------------ */
/*  Game module                                                        */
/* ------------------------------------------------------------------ */

const game: GameModule = {
  id: 'memory-game',
  name: 'Jogo da Memoria',
  description: 'Encontre todos os pares e treine sua memoria!',
  icon: '🃏',
  difficulty: 'easy',

  init(el: HTMLElement) {
    container = el;

    // Inject scoped styles
    const style = document.createElement('style');
    style.textContent = STYLES;
    container.appendChild(style);

    // Reset state
    cards = createDeck();
    flippedCards = [];
    moves = 0;
    matchedPairs = 0;
    elapsedSeconds = 0;
    isLocked = false;

    // Build UI
    const wrapper = document.createElement('div');
    wrapper.className = 'mg-root';
    wrapper.innerHTML = `
      <div class="mg-header">
        <span class="mg-title">🃏 Jogo da Memoria</span>
        <button class="mg-btn" id="mg-new-game">Novo Jogo</button>
      </div>

      <div class="mg-stats">
        <div class="mg-stat">
          <span class="mg-stat-label">Movimentos</span>
          <span class="mg-stat-value" id="mg-moves">0</span>
        </div>
        <div class="mg-stat">
          <span class="mg-stat-label">Tempo</span>
          <span class="mg-stat-value" id="mg-timer">00:00</span>
        </div>
        <div class="mg-stat">
          <span class="mg-stat-label">Melhor</span>
          <span class="mg-stat-value" id="mg-best">--</span>
        </div>
      </div>

      <div style="position:relative; width:100%;">
        <div class="mg-grid" id="mg-grid">
          ${buildGrid()}
        </div>

        <div class="mg-victory" id="mg-victory">
          <div class="mg-victory-icon">🏆</div>
          <div class="mg-victory-title">Parabens!</div>
          <div class="mg-victory-stats" id="mg-victory-stats"></div>
          <button class="mg-btn" id="mg-victory-replay">Jogar Novamente</button>
        </div>
      </div>
    `;

    container.appendChild(wrapper);

    // Single delegated listener
    container.addEventListener('click', handleClick);
  },

  destroy() {
    stopTimer();
    if (container) {
      container.removeEventListener('click', handleClick);
      container.innerHTML = '';
    }
    container = null;
    cards = [];
    flippedCards = [];
    isLocked = false;
  },
};

registerGame(game);
export default game;
