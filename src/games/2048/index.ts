import { registerGame } from '../registry';
import type { GameModule } from '../types';

/* ── Types ────────────────────────────────────────────────── */

type Cell = number; // 0 = empty, else power-of-two value
type Grid = Cell[][];
interface Position { r: number; c: number }
interface TileAnim {
  value: number;
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  merged?: boolean;
}

/* ── State held across init/destroy ───────────────────────── */

let grid: Grid = [];
let score = 0;
let bestScore = 0;
let won = false;
let keepPlaying = false;
let gameOver = false;
let prevGrid: Grid | null = null;
let prevScore: number | null = null;
let moveAnimations: TileAnim[] = [];
let newTilePos: Position | null = null;

let container: HTMLElement | null = null;
let styleEl: HTMLStyleElement | null = null;
let boundKeyDown: ((e: KeyboardEvent) => void) | null = null;
let touchStartX = 0;
let touchStartY = 0;
let boundTouchStart: ((e: TouchEvent) => void) | null = null;
let boundTouchEnd: ((e: TouchEvent) => void) | null = null;
let animTimeouts: number[] = [];

const STORAGE_BEST = '2048-best-score';
const SIZE = 4;
const GAP = 6; // px gap between cells, used in position calc

/* ── Color map for tile values ────────────────────────────── */

function tileColor(v: number): { bg: string; fg: string } {
  const map: Record<number, { bg: string; fg: string }> = {
    2:    { bg: '#eee4da', fg: '#776e65' },
    4:    { bg: '#ede0c8', fg: '#776e65' },
    8:    { bg: '#f2b179', fg: '#f9f6f2' },
    16:   { bg: '#f59563', fg: '#f9f6f2' },
    32:   { bg: '#f67c5f', fg: '#f9f6f2' },
    64:   { bg: '#f65e3b', fg: '#f9f6f2' },
    128:  { bg: '#edcf72', fg: '#f9f6f2' },
    256:  { bg: '#edcc61', fg: '#f9f6f2' },
    512:  { bg: '#edc850', fg: '#f9f6f2' },
    1024: { bg: '#edc53f', fg: '#f9f6f2' },
    2048: { bg: '#edc22e', fg: '#f9f6f2' },
  };
  if (map[v]) return map[v];
  // Super tiles (4096+) get neon glow
  return { bg: '#3c3a32', fg: '#f9f6f2' };
}

function tileFontSize(v: number): string {
  if (v < 100) return '2rem';
  if (v < 1000) return '1.7rem';
  if (v < 10000) return '1.35rem';
  return '1.1rem';
}

/* ── Position helpers: map (row,col) to CSS percent positions ── */

// Each cell occupies (100% - (SIZE+1)*GAP) / SIZE of the container,
// offset by GAP from the edges and between cells.
// We use calc() expressions so the browser resolves them at render time.
function cellLeft(c: number): string {
  // gap + c * (cellSize + gap)
  return `calc(${GAP}px + ${c} * ((100% - ${(SIZE + 1) * GAP}px) / ${SIZE} + ${GAP}px))`;
}
function cellTop(r: number): string {
  return `calc(${GAP}px + ${r} * ((100% - ${(SIZE + 1) * GAP}px) / ${SIZE} + ${GAP}px))`;
}
const CELL_SIZE = `calc((100% - ${(SIZE + 1) * GAP}px) / ${SIZE})`;

/* ── Grid helpers ─────────────────────────────────────────── */

function emptyGrid(): Grid {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function cloneGrid(g: Grid): Grid {
  return g.map(row => [...row]);
}

function emptyCells(g: Grid): Position[] {
  const cells: Position[] = [];
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++)
      if (g[r][c] === 0) cells.push({ r, c });
  return cells;
}

function spawnTile(g: Grid): Position | null {
  const avail = emptyCells(g);
  if (avail.length === 0) return null;
  const pos = avail[Math.floor(Math.random() * avail.length)];
  g[pos.r][pos.c] = Math.random() < 0.9 ? 2 : 4;
  return pos;
}

/* ── Move logic ───────────────────────────────────────────── */

type Direction = 'up' | 'down' | 'left' | 'right';

function move(g: Grid, dir: Direction): { grid: Grid; score: number; moved: boolean; anims: TileAnim[] } {
  const ng = emptyGrid();
  let gained = 0;
  let moved = false;
  const anims: TileAnim[] = [];

  const lines = getLinesForDirection(g, dir);

  for (let li = 0; li < SIZE; li++) {
    const line = lines[li];
    const merged: boolean[] = Array(SIZE).fill(false);
    const result: { value: number; origR: number; origC: number; mergedFrom?: { r: number; c: number } }[] = [];

    for (const cell of line) {
      if (cell.value === 0) continue;
      if (result.length > 0) {
        const last = result[result.length - 1];
        if (last.value === cell.value && !merged[result.length - 1]) {
          last.value *= 2;
          last.mergedFrom = { r: cell.r, c: cell.c };
          merged[result.length - 1] = true;
          gained += last.value;
          continue;
        }
      }
      result.push({ value: cell.value, origR: cell.r, origC: cell.c });
    }

    for (let i = 0; i < result.length; i++) {
      const dest = getDestination(li, i, dir);
      ng[dest.r][dest.c] = result[i].value;

      anims.push({
        value: result[i].value,
        fromR: result[i].origR,
        fromC: result[i].origC,
        toR: dest.r,
        toC: dest.c,
        merged: !!result[i].mergedFrom,
      });
      if (result[i].mergedFrom) {
        anims.push({
          value: result[i].value / 2,
          fromR: result[i].mergedFrom!.r,
          fromC: result[i].mergedFrom!.c,
          toR: dest.r,
          toC: dest.c,
          merged: false,
        });
      }

      if (result[i].origR !== dest.r || result[i].origC !== dest.c) moved = true;
      if (result[i].mergedFrom) moved = true;
    }
  }

  return { grid: ng, score: gained, moved, anims };
}

function getLinesForDirection(g: Grid, dir: Direction) {
  const lines: { value: number; r: number; c: number }[][] = [];
  for (let i = 0; i < SIZE; i++) {
    const line: { value: number; r: number; c: number }[] = [];
    for (let j = 0; j < SIZE; j++) {
      let r = 0, c = 0;
      switch (dir) {
        case 'left':  r = i; c = j; break;
        case 'right': r = i; c = SIZE - 1 - j; break;
        case 'up':    r = j; c = i; break;
        case 'down':  r = SIZE - 1 - j; c = i; break;
      }
      line.push({ value: g[r][c], r, c });
    }
    lines.push(line);
  }
  return lines;
}

function getDestination(lineIdx: number, posInLine: number, dir: Direction): Position {
  switch (dir) {
    case 'left':  return { r: lineIdx, c: posInLine };
    case 'right': return { r: lineIdx, c: SIZE - 1 - posInLine };
    case 'up':    return { r: posInLine, c: lineIdx };
    case 'down':  return { r: SIZE - 1 - posInLine, c: lineIdx };
  }
}

function canMove(g: Grid): boolean {
  if (emptyCells(g).length > 0) return true;
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const v = g[r][c];
      if (c < SIZE - 1 && g[r][c + 1] === v) return true;
      if (r < SIZE - 1 && g[r + 1][c] === v) return true;
    }
  }
  return false;
}

function hasWon(g: Grid): boolean {
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++)
      if (g[r][c] >= 2048) return true;
  return false;
}

/* ── Execute a move ───────────────────────────────────────── */

function executeMove(dir: Direction) {
  if (gameOver) return;
  if (won && !keepPlaying) return;

  const result = move(grid, dir);
  if (!result.moved) return;

  // Save undo state
  prevGrid = cloneGrid(grid);
  prevScore = score;

  grid = result.grid;
  score += result.score;
  moveAnimations = result.anims;

  newTilePos = spawnTile(grid);

  if (score > bestScore) {
    bestScore = score;
    try { localStorage.setItem(STORAGE_BEST, String(bestScore)); } catch { /* noop */ }
  }

  if (!won && hasWon(grid)) {
    won = true;
  }

  if (!canMove(grid)) {
    gameOver = true;
  }

  render();
}

/* ── Undo ─────────────────────────────────────────────────── */

function undo() {
  if (!prevGrid) return;
  grid = prevGrid;
  score = prevScore ?? score;
  prevGrid = null;
  prevScore = null;
  gameOver = false;
  moveAnimations = [];
  newTilePos = null;
  render();
}

/* ── New game ─────────────────────────────────────────────── */

function newGame() {
  grid = emptyGrid();
  score = 0;
  won = false;
  keepPlaying = false;
  gameOver = false;
  prevGrid = null;
  prevScore = null;
  moveAnimations = [];
  newTilePos = null;

  spawnTile(grid);
  spawnTile(grid);
  render();
}

/* ── Render ───────────────────────────────────────────────── */

function render() {
  if (!container) return;

  const root = container.querySelector('.game-2048-root') as HTMLElement;
  if (!root) return;

  // Score displays
  const scoreEl = root.querySelector('.g2048-score-val') as HTMLElement;
  const bestEl = root.querySelector('.g2048-best-val') as HTMLElement;
  if (scoreEl) scoreEl.textContent = String(score);
  if (bestEl) bestEl.textContent = String(bestScore);

  // Tile layer
  const tileLayer = root.querySelector('.g2048-tile-layer') as HTMLElement;
  if (!tileLayer) return;

  // Clear old tiles
  tileLayer.innerHTML = '';

  // Clear pending animation timeouts
  for (const tid of animTimeouts) clearTimeout(tid);
  animTimeouts = [];

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const v = grid[r][c];
      if (v === 0) continue;

      const colors = tileColor(v);
      const tile = document.createElement('div');
      tile.className = 'g2048-tile';
      tile.textContent = String(v);

      const superGlow = v >= 2048 ? 'box-shadow: 0 0 20px 5px rgba(237,194,46,0.5);' : '';

      tile.style.cssText = `
        position: absolute;
        width: ${CELL_SIZE};
        height: ${CELL_SIZE};
        top: ${cellTop(r)};
        left: ${cellLeft(c)};
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: var(--font-ui, 'Segoe UI', sans-serif);
        font-weight: 800;
        font-size: ${tileFontSize(v)};
        color: ${colors.fg};
        background: ${colors.bg};
        border-radius: var(--radius-md, 8px);
        box-sizing: border-box;
        z-index: 2;
        ${superGlow}
      `;

      // Check for slide animation
      let didSlide = false;
      const slideAnim = moveAnimations.find(a => a.toR === r && a.toC === c && !a.merged);
      const mergeAnim = moveAnimations.find(a => a.toR === r && a.toC === c && a.merged);

      if (slideAnim && (slideAnim.fromR !== slideAnim.toR || slideAnim.fromC !== slideAnim.toC)) {
        // Start at old position
        tile.style.top = cellTop(slideAnim.fromR);
        tile.style.left = cellLeft(slideAnim.fromC);
        didSlide = true;

        // Animate to new position on next frame
        requestAnimationFrame(() => {
          tile.style.transition = 'top 120ms ease-in-out, left 120ms ease-in-out';
          tile.style.top = cellTop(r);
          tile.style.left = cellLeft(c);
        });
      }

      if (mergeAnim) {
        // Pop effect after slide completes
        tile.style.transform = 'scale(1)';
        const delay = didSlide ? 120 : 0;
        const tid = window.setTimeout(() => {
          tile.style.transition = 'transform 100ms ease-in-out';
          tile.style.transform = 'scale(1.18)';
          const tid2 = window.setTimeout(() => {
            tile.style.transition = 'transform 100ms ease-in-out';
            tile.style.transform = 'scale(1)';
          }, 100);
          animTimeouts.push(tid2);
        }, delay);
        animTimeouts.push(tid);
      }

      // New tile fade-in
      if (newTilePos && newTilePos.r === r && newTilePos.c === c) {
        tile.style.opacity = '0';
        tile.style.transform = 'scale(0.4)';
        const tid = window.setTimeout(() => {
          tile.style.transition = 'opacity 160ms ease-out, transform 160ms ease-out';
          tile.style.opacity = '1';
          tile.style.transform = 'scale(1)';
        }, 140);
        animTimeouts.push(tid);
      }

      tileLayer.appendChild(tile);
    }
  }

  // Clear animation state for next turn
  moveAnimations = [];
  newTilePos = null;

  // Overlays
  const overlay = root.querySelector('.g2048-overlay') as HTMLElement;
  if (!overlay) return;

  if (gameOver) {
    overlay.innerHTML = `
      <div class="g2048-overlay-inner">
        <p style="font-size:1.6rem;font-weight:800;margin-bottom:var(--space-3,12px);">Game Over!</p>
        <p style="margin-bottom:var(--space-4,16px);color:var(--color-text-muted,#aaa);">Pontuacao final: ${score}</p>
        <button class="g2048-btn g2048-overlay-btn">Novo Jogo</button>
      </div>
    `;
    overlay.style.display = 'flex';
    overlay.querySelector('.g2048-overlay-btn')?.addEventListener('click', newGame);
  } else if (won && !keepPlaying) {
    overlay.innerHTML = `
      <div class="g2048-overlay-inner">
        <p style="font-size:1.6rem;font-weight:800;margin-bottom:var(--space-3,12px);color:#edcf72;">Voce Venceu!</p>
        <p style="margin-bottom:var(--space-4,16px);color:var(--color-text-muted,#aaa);">Pontuacao: ${score}</p>
        <div style="display:flex;gap:var(--space-3,12px);justify-content:center;flex-wrap:wrap;">
          <button class="g2048-btn g2048-continue-btn">Continuar</button>
          <button class="g2048-btn g2048-overlay-btn">Novo Jogo</button>
        </div>
      </div>
    `;
    overlay.style.display = 'flex';
    overlay.querySelector('.g2048-continue-btn')?.addEventListener('click', () => {
      keepPlaying = true;
      overlay.style.display = 'none';
    });
    overlay.querySelector('.g2048-overlay-btn')?.addEventListener('click', newGame);
  } else {
    overlay.style.display = 'none';
  }
}

/* ── Build the initial DOM ────────────────────────────────── */

function buildDOM(el: HTMLElement) {
  styleEl = document.createElement('style');
  styleEl.textContent = `
    .game-2048-root {
      display: flex;
      flex-direction: column;
      align-items: center;
      width: 100%;
      max-width: 480px;
      margin: 0 auto;
      padding: var(--space-4, 16px);
      box-sizing: border-box;
      user-select: none;
      -webkit-user-select: none;
      touch-action: none;
      font-family: var(--font-ui, 'Segoe UI', sans-serif);
      color: var(--color-text, #e0e0e0);
    }

    .g2048-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      margin-bottom: var(--space-4, 16px);
      gap: var(--space-3, 12px);
      flex-wrap: wrap;
    }

    .g2048-title {
      font-size: 2.2rem;
      font-weight: 900;
      background: linear-gradient(135deg, #edcf72, #f2b179, #f67c5f);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
      letter-spacing: -1px;
    }

    .g2048-scores {
      display: flex;
      gap: var(--space-2, 8px);
    }

    .g2048-score-box {
      background: var(--color-bg-secondary, #1a1a2e);
      border: 1px solid var(--color-border, #333);
      border-radius: var(--radius-md, 8px);
      padding: var(--space-2, 8px) var(--space-3, 12px);
      text-align: center;
      min-width: 70px;
    }

    .g2048-score-label {
      font-size: 0.65rem;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: var(--color-text-muted, #aaa);
      margin-bottom: 2px;
    }

    .g2048-score-val, .g2048-best-val {
      font-size: 1.2rem;
      font-weight: 800;
      color: var(--color-text, #e0e0e0);
      font-family: var(--font-mono, monospace);
    }

    .g2048-controls {
      display: flex;
      gap: var(--space-2, 8px);
      width: 100%;
      margin-bottom: var(--space-4, 16px);
    }

    .g2048-btn {
      flex: 1;
      padding: var(--space-2, 8px) var(--space-3, 12px);
      border: 1px solid var(--color-border, #333);
      border-radius: var(--radius-md, 8px);
      background: var(--color-bg-secondary, #1a1a2e);
      color: var(--color-text, #e0e0e0);
      font-family: var(--font-ui, 'Segoe UI', sans-serif);
      font-size: 0.85rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 150ms, border-color 150ms;
      white-space: nowrap;
    }

    .g2048-btn:hover {
      background: var(--color-primary, #6c63ff);
      border-color: var(--color-primary, #6c63ff);
      color: #fff;
    }

    .g2048-btn:active {
      transform: scale(0.97);
    }

    .g2048-board {
      position: relative;
      width: 100%;
      padding-bottom: 100%; /* 1:1 aspect ratio */
      border-radius: var(--radius-lg, 12px);
      overflow: hidden;
    }

    .g2048-bg-grid {
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      background: var(--color-bg-secondary, #1a1a2e);
      border: 2px solid var(--color-border, #333);
      border-radius: var(--radius-lg, 12px);
      display: grid;
      grid-template-columns: repeat(${SIZE}, 1fr);
      grid-template-rows: repeat(${SIZE}, 1fr);
      gap: ${GAP}px;
      padding: ${GAP}px;
    }

    .g2048-cell {
      background: rgba(255, 255, 255, 0.05);
      border-radius: var(--radius-md, 8px);
    }

    .g2048-tile-layer {
      position: absolute;
      top: 2px; left: 2px; right: 2px; bottom: 2px;
      pointer-events: none;
      border-radius: var(--radius-lg, 12px);
    }

    .g2048-tile {
      pointer-events: none;
    }

    .g2048-overlay {
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0, 0, 0, 0.65);
      display: none;
      align-items: center;
      justify-content: center;
      border-radius: var(--radius-lg, 12px);
      z-index: 10;
      backdrop-filter: blur(3px);
    }

    .g2048-overlay-inner {
      text-align: center;
      padding: var(--space-6, 24px);
    }

    .g2048-hint {
      margin-top: var(--space-3, 12px);
      font-size: 0.75rem;
      color: var(--color-text-muted, #aaa);
      text-align: center;
    }

    @media (max-width: 480px) {
      .game-2048-root {
        padding: var(--space-2, 8px);
      }
      .g2048-title {
        font-size: 1.6rem;
      }
      .g2048-score-box {
        min-width: 55px;
        padding: var(--space-1, 4px) var(--space-2, 8px);
      }
      .g2048-score-val, .g2048-best-val {
        font-size: 1rem;
      }
    }
  `;
  document.head.appendChild(styleEl);

  // Background cells
  let cellsHTML = '';
  for (let i = 0; i < SIZE * SIZE; i++) {
    cellsHTML += '<div class="g2048-cell"></div>';
  }

  el.innerHTML = `
    <div class="game-2048-root">
      <div class="g2048-header">
        <div class="g2048-title">2048</div>
        <div class="g2048-scores">
          <div class="g2048-score-box">
            <div class="g2048-score-label">Score</div>
            <div class="g2048-score-val">0</div>
          </div>
          <div class="g2048-score-box">
            <div class="g2048-score-label">Melhor</div>
            <div class="g2048-best-val">0</div>
          </div>
        </div>
      </div>
      <div class="g2048-controls">
        <button class="g2048-btn g2048-new-btn">Novo Jogo</button>
        <button class="g2048-btn g2048-undo-btn">Desfazer</button>
      </div>
      <div class="g2048-board">
        <div class="g2048-bg-grid">${cellsHTML}</div>
        <div class="g2048-tile-layer"></div>
        <div class="g2048-overlay"></div>
      </div>
      <div class="g2048-hint">Setas / WASD para mover &bull; Swipe no mobile</div>
    </div>
  `;

  el.querySelector('.g2048-new-btn')?.addEventListener('click', newGame);
  el.querySelector('.g2048-undo-btn')?.addEventListener('click', undo);
}

/* ── Input handling ───────────────────────────────────────── */

function setupInput() {
  boundKeyDown = (e: KeyboardEvent) => {
    let dir: Direction | null = null;
    switch (e.key) {
      case 'ArrowUp':    case 'w': case 'W': dir = 'up'; break;
      case 'ArrowDown':  case 's': case 'S': dir = 'down'; break;
      case 'ArrowLeft':  case 'a': case 'A': dir = 'left'; break;
      case 'ArrowRight': case 'd': case 'D': dir = 'right'; break;
    }
    if (dir) {
      e.preventDefault();
      executeMove(dir);
    }
  };
  document.addEventListener('keydown', boundKeyDown);

  // Touch / Swipe
  const board = container?.querySelector('.g2048-board') as HTMLElement | null;
  if (board) {
    boundTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    };

    boundTouchEnd = (e: TouchEvent) => {
      if (e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      const MIN_SWIPE = 30;
      if (Math.max(absDx, absDy) < MIN_SWIPE) return;

      let dir: Direction;
      if (absDx > absDy) {
        dir = dx > 0 ? 'right' : 'left';
      } else {
        dir = dy > 0 ? 'down' : 'up';
      }
      executeMove(dir);
    };

    board.addEventListener('touchstart', boundTouchStart, { passive: true });
    board.addEventListener('touchend', boundTouchEnd, { passive: true });
  }
}

/* ── Game module ──────────────────────────────────────────── */

const game: GameModule = {
  id: '2048',
  name: '2048',
  description: 'Deslize e combine os blocos ate chegar a 2048!',
  icon: '🔢',
  difficulty: 'hard',

  init(el: HTMLElement) {
    container = el;

    // Load best score
    try {
      const stored = localStorage.getItem(STORAGE_BEST);
      if (stored) bestScore = parseInt(stored, 10) || 0;
    } catch { /* noop */ }

    buildDOM(el);
    setupInput();
    newGame();
  },

  destroy() {
    if (boundKeyDown) {
      document.removeEventListener('keydown', boundKeyDown);
      boundKeyDown = null;
    }

    const board = container?.querySelector('.g2048-board') as HTMLElement | null;
    if (board) {
      if (boundTouchStart) {
        board.removeEventListener('touchstart', boundTouchStart);
        boundTouchStart = null;
      }
      if (boundTouchEnd) {
        board.removeEventListener('touchend', boundTouchEnd);
        boundTouchEnd = null;
      }
    }

    for (const tid of animTimeouts) clearTimeout(tid);
    animTimeouts = [];

    if (styleEl && styleEl.parentNode) {
      styleEl.parentNode.removeChild(styleEl);
      styleEl = null;
    }

    container = null;
    grid = [];
    score = 0;
    won = false;
    keepPlaying = false;
    gameOver = false;
    prevGrid = null;
    prevScore = null;
    moveAnimations = [];
    newTilePos = null;
  },
};

registerGame(game);
export default game;
