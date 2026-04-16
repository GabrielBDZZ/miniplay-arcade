/**
 * Jogo da Velha (Tic Tac Toe) — Player vs AI
 * Uses minimax algorithm for unbeatable AI.
 */

import { registerGame } from '../registry';
import type { GameModule } from '../types';

type CellValue = '' | 'X' | 'O';
type Board = CellValue[];

let timeouts: number[] = [];
let container: HTMLElement | null = null;

// Session score
let score = { wins: 0, losses: 0, draws: 0 };

// Game state
let board: Board = Array(9).fill('');
let gameActive = true;
let playerTurn = true;

const WINNING_COMBOS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
  [0, 4, 8], [2, 4, 6],             // diagonals
];

// --- AI (Minimax) ---

function evaluate(b: Board): number | null {
  for (const combo of WINNING_COMBOS) {
    const [a, c, d] = combo;
    if (b[a] && b[a] === b[c] && b[a] === b[d]) {
      return b[a] === 'O' ? 10 : -10;
    }
  }
  if (b.every(cell => cell !== '')) return 0;
  return null;
}

function minimax(b: Board, isMaximizing: boolean, depth: number): number {
  const result = evaluate(b);
  if (result !== null) return result - (isMaximizing ? depth : -depth);

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (b[i] === '') {
        b[i] = 'O';
        best = Math.max(best, minimax(b, false, depth + 1));
        b[i] = '';
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (b[i] === '') {
        b[i] = 'X';
        best = Math.min(best, minimax(b, true, depth + 1));
        b[i] = '';
      }
    }
    return best;
  }
}

function getBestMove(): number {
  let bestVal = -Infinity;
  let bestMove = -1;
  for (let i = 0; i < 9; i++) {
    if (board[i] === '') {
      board[i] = 'O';
      const moveVal = minimax(board, false, 0);
      board[i] = '';
      if (moveVal > bestVal) {
        bestVal = moveVal;
        bestMove = i;
      }
    }
  }
  return bestMove;
}

// --- Rendering ---

function getWinningCombo(): number[] | null {
  for (const combo of WINNING_COMBOS) {
    const [a, b, c] = combo;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return combo;
    }
  }
  return null;
}

function checkDraw(): boolean {
  return board.every(cell => cell !== '');
}

function render() {
  if (!container) return;

  const winCombo = getWinningCombo();

  container.innerHTML = `
    <style>
      .ttt-root {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--space-6);
        padding: var(--space-4);
        font-family: var(--font-ui);
        color: var(--color-text);
        user-select: none;
        max-width: 420px;
        margin: 0 auto;
      }

      .ttt-title {
        font-size: var(--text-2xl);
        font-weight: var(--font-medium);
        letter-spacing: -0.02em;
        text-align: center;
        margin: 0;
      }

      .ttt-scoreboard {
        display: flex;
        gap: var(--space-6);
        justify-content: center;
        flex-wrap: wrap;
      }

      .ttt-score-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--space-1);
        min-width: 64px;
      }

      .ttt-score-label {
        font-size: var(--text-xs);
        font-weight: var(--font-medium);
        font-family: var(--font-mono);
        color: var(--color-text-muted);
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }

      .ttt-score-value {
        font-size: var(--text-2xl);
        font-weight: var(--font-semibold);
        font-family: var(--font-mono);
      }

      .ttt-score-wins { color: var(--color-success); }
      .ttt-score-draws { color: var(--color-accent); }
      .ttt-score-losses { color: var(--color-error); }

      .ttt-status {
        font-size: var(--text-lg);
        font-weight: var(--font-medium);
        min-height: 2em;
        display: flex;
        align-items: center;
        justify-content: center;
        text-align: center;
      }

      .ttt-status.ttt-victory {
        color: var(--color-success);
        animation: ttt-pulse 0.6s ease-in-out 3;
      }

      .ttt-status.ttt-defeat {
        color: var(--color-error);
        animation: ttt-shake 0.4s ease-in-out;
      }

      .ttt-status.ttt-draw {
        color: var(--color-accent);
        animation: ttt-pulse 0.6s ease-in-out 2;
      }

      @keyframes ttt-pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.7; transform: scale(1.08); }
      }

      @keyframes ttt-shake {
        0%, 100% { transform: translateX(0); }
        20% { transform: translateX(-6px); }
        40% { transform: translateX(6px); }
        60% { transform: translateX(-4px); }
        80% { transform: translateX(4px); }
      }

      @keyframes ttt-pop {
        0% { transform: scale(0); opacity: 0; }
        60% { transform: scale(1.2); }
        100% { transform: scale(1); opacity: 1; }
      }

      @keyframes ttt-win-glow {
        0%, 100% { box-shadow: 0 0 8px rgba(62, 207, 142, 0.4); }
        50% { box-shadow: 0 0 24px rgba(62, 207, 142, 0.8); }
      }

      .ttt-board {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
        background: var(--color-border);
        border-radius: var(--radius-lg);
        padding: 6px;
        box-shadow: var(--shadow-lg);
        width: 100%;
        max-width: 340px;
        aspect-ratio: 1;
      }

      .ttt-cell {
        background: var(--color-bg-card);
        border: none;
        border-radius: var(--radius-md);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: clamp(2rem, 8vw, 3.5rem);
        font-weight: var(--font-bold);
        cursor: pointer;
        transition: background var(--transition-fast), transform var(--transition-fast);
        aspect-ratio: 1;
        padding: 0;
        line-height: 1;
        outline: none;
      }

      .ttt-cell:hover:not(.ttt-cell-filled):not(.ttt-cell-disabled) {
        background: var(--color-bg-card-hover);
        transform: scale(1.04);
      }

      .ttt-cell:active:not(.ttt-cell-filled):not(.ttt-cell-disabled) {
        transform: scale(0.96);
      }

      .ttt-cell-filled {
        cursor: default;
      }

      .ttt-cell-disabled {
        cursor: default;
        opacity: 0.7;
      }

      .ttt-cell-x {
        color: var(--color-primary-light);
        text-shadow: 0 0 12px rgba(62, 207, 142, 0.5);
      }

      .ttt-cell-o {
        color: var(--color-secondary-light);
        text-shadow: 0 0 12px rgba(107, 110, 250, 0.5);
      }

      .ttt-cell-new {
        animation: ttt-pop 0.3s ease-out;
      }

      .ttt-cell-win {
        background: rgba(62, 207, 142, 0.15) !important;
        animation: ttt-win-glow 1s ease-in-out infinite;
      }

      .ttt-actions {
        display: flex;
        gap: var(--space-3);
        flex-wrap: wrap;
        justify-content: center;
      }

      .ttt-btn {
        font-family: var(--font-ui);
        font-size: var(--text-sm);
        font-weight: var(--font-semibold);
        padding: var(--space-2) var(--space-5);
        border: 2px solid var(--color-border);
        border-radius: var(--radius-full);
        cursor: pointer;
        transition: all var(--transition-fast);
        color: var(--color-text);
        background: var(--color-bg-card);
      }

      .ttt-btn:hover {
        border-color: var(--color-brand);
        background: var(--color-bg-card-hover);
        box-shadow: 0 0 16px rgba(62, 207, 142, 0.2);
      }

      .ttt-btn-primary {
        background: var(--color-brand);
        border-color: var(--color-brand);
        color: #111;
      }

      .ttt-btn-primary:hover {
        background: var(--color-primary-dark);
        border-color: var(--color-primary-dark);
        color: #111;
      }

      .ttt-turn-indicator {
        font-size: var(--text-sm);
        color: var(--color-text-dim);
      }
    </style>

    <div class="ttt-root">
      <div class="ttt-scoreboard">
        <div class="ttt-score-item">
          <span class="ttt-score-label">Vitorias</span>
          <span class="ttt-score-value ttt-score-wins">${score.wins}</span>
        </div>
        <div class="ttt-score-item">
          <span class="ttt-score-label">Empates</span>
          <span class="ttt-score-value ttt-score-draws">${score.draws}</span>
        </div>
        <div class="ttt-score-item">
          <span class="ttt-score-label">Derrotas</span>
          <span class="ttt-score-value ttt-score-losses">${score.losses}</span>
        </div>
      </div>

      <div class="ttt-status ${getStatusClass()}">${getStatusText()}</div>

      <div class="ttt-board" id="ttt-board">
        ${board.map((cell, i) => {
          const isFilled = cell !== '';
          const isWin = winCombo?.includes(i) ?? false;
          const isDisabled = !gameActive || !playerTurn;
          const classes = [
            'ttt-cell',
            isFilled ? 'ttt-cell-filled' : '',
            isFilled ? `ttt-cell-${cell.toLowerCase()}` : '',
            isWin ? 'ttt-cell-win' : '',
            isDisabled && !isFilled ? 'ttt-cell-disabled' : '',
          ].filter(Boolean).join(' ');

          return `<button class="${classes}" data-index="${i}" ${isDisabled || isFilled ? '' : ''}>${cell}</button>`;
        }).join('')}
      </div>

      <div class="ttt-actions">
        <button class="ttt-btn ttt-btn-primary" id="ttt-new-game">Novo Jogo</button>
        <button class="ttt-btn" id="ttt-reset-score">Zerar Placar</button>
      </div>

      ${gameActive && playerTurn ? '<div class="ttt-turn-indicator">Sua vez (X)</div>' : ''}
      ${gameActive && !playerTurn ? '<div class="ttt-turn-indicator">IA pensando...</div>' : ''}
    </div>
  `;

  // Bind events
  const boardEl = container.querySelector('#ttt-board');
  boardEl?.addEventListener('click', handleCellClick);

  container.querySelector('#ttt-new-game')?.addEventListener('click', newGame);
  container.querySelector('#ttt-reset-score')?.addEventListener('click', resetScore);
}

function getStatusText(): string {
  const winner = getWinningCombo();
  if (winner) {
    const winnerMark = board[winner[0]];
    return winnerMark === 'X' ? 'Voce venceu!' : 'A IA venceu!';
  }
  if (checkDraw()) return 'Empate!';
  return '';
}

function getStatusClass(): string {
  const winner = getWinningCombo();
  if (winner) {
    return board[winner[0]] === 'X' ? 'ttt-victory' : 'ttt-defeat';
  }
  if (checkDraw()) return 'ttt-draw';
  return '';
}

// --- Event Handlers ---

function handleCellClick(e: Event) {
  const target = e.target as HTMLElement;
  const index = target.dataset.index;
  if (index === undefined) return;

  const i = parseInt(index, 10);
  if (board[i] !== '' || !gameActive || !playerTurn) return;

  // Player move
  board[i] = 'X';
  playerTurn = false;

  // Check result after player move
  if (getWinningCombo()) {
    gameActive = false;
    score.wins++;
    render();
    return;
  }

  if (checkDraw()) {
    gameActive = false;
    score.draws++;
    render();
    return;
  }

  render();

  // AI move with a brief delay for feel
  const t = window.setTimeout(() => {
    if (!gameActive) return;
    const aiMove = getBestMove();
    if (aiMove !== -1) {
      board[aiMove] = 'O';

      if (getWinningCombo()) {
        gameActive = false;
        score.losses++;
      } else if (checkDraw()) {
        gameActive = false;
        score.draws++;
      }

      playerTurn = true;
      render();

      // Add pop animation to the AI's cell
      if (container) {
        const newCell = container.querySelector(`[data-index="${aiMove}"]`);
        newCell?.classList.add('ttt-cell-new');
      }
    }
  }, 400) as unknown as number;

  timeouts.push(t);
}

function newGame() {
  board = Array(9).fill('');
  gameActive = true;
  playerTurn = true;
  render();
}

function resetScore() {
  score = { wins: 0, losses: 0, draws: 0 };
  newGame();
}

// --- Game Module ---

const game: GameModule = {
  id: 'tic-tac-toe',
  name: 'Jogo da Velha',
  description: 'Desafie a IA neste classico jogo de estrategia!',
  icon: '❌',
  difficulty: 'easy',

  init(el: HTMLElement) {
    container = el;
    // Reset game state but keep session score
    board = Array(9).fill('');
    gameActive = true;
    playerTurn = true;
    render();
  },

  destroy() {
    // Clear all pending timeouts
    timeouts.forEach(t => clearTimeout(t));
    timeouts = [];

    // Remove event listeners by clearing container reference
    if (container) {
      container.innerHTML = '';
      container = null;
    }
  },
};

registerGame(game);
export default game;
