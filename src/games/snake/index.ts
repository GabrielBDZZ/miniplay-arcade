import { registerGame } from '../registry';
import type { GameModule } from '../types';

// ---------------------------------------------------------------------------
// State types
// ---------------------------------------------------------------------------

interface Point {
  x: number;
  y: number;
}

type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type GameState = 'START' | 'PLAYING' | 'GAME_OVER';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const GRID_SIZE = 20;
const BASE_SPEED = 150; // ms per tick at length 1
const MIN_SPEED = 60;   // fastest possible tick
const SPEED_DECREMENT = 3; // ms faster per segment gained

// ---------------------------------------------------------------------------
// Module-level references for cleanup
// ---------------------------------------------------------------------------

let animationId: number | null = null;
let lastTick = 0;
let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let containerRef: HTMLElement | null = null;
let resizeObserver: ResizeObserver | null = null;

// Input handlers stored so we can removeEventListener on destroy
let handleKeyDown: ((e: KeyboardEvent) => void) | null = null;
let handleTouchStart: ((e: TouchEvent) => void) | null = null;
let handleTouchEnd: ((e: TouchEvent) => void) | null = null;

// Game state
let state: GameState = 'START';
let snake: Point[] = [];
let direction: Direction = 'RIGHT';
let nextDirection: Direction = 'RIGHT';
let food: Point = { x: 0, y: 0 };
let score = 0;
let highScore = 0;

// Touch tracking
let touchStartX = 0;
let touchStartY = 0;

// Resolved CSS colors (read once from computed styles)
let colors = {
  bgPrimary: '#121212',
  bgSecondary: '#171717',
  bgCard: '#1F1F1F',
  primary: '#3ECF8E',
  primaryLight: '#84DEB5',
  secondary: '#6B6EFA',
  accent: '#f59e0b',
  accentLight: '#fbbf24',
  success: '#3ECF8E',
  error: '#E54D2E',
  text: '#FAFAFA',
  textMuted: '#898989',
  border: '#2E2E2E',
};

// Cached cell size
let cellSize = 0;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function loadHighScore(): number {
  try {
    return Number(localStorage.getItem('snake_highscore') ?? 0);
  } catch {
    return 0;
  }
}

function saveHighScore(val: number): void {
  try {
    localStorage.setItem('snake_highscore', String(val));
  } catch {
    // ignore
  }
}

function resolveColors(container: HTMLElement): void {
  const s = getComputedStyle(container);
  const g = (prop: string) => s.getPropertyValue(prop).trim();
  colors = {
    bgPrimary: g('--color-bg-primary') || colors.bgPrimary,
    bgSecondary: g('--color-bg-secondary') || colors.bgSecondary,
    bgCard: g('--color-bg-card') || colors.bgCard,
    primary: g('--color-primary') || colors.primary,
    primaryLight: g('--color-primary-light') || colors.primaryLight,
    secondary: g('--color-secondary') || colors.secondary,
    accent: g('--color-accent') || colors.accent,
    accentLight: g('--color-accent-light') || colors.accentLight,
    success: g('--color-success') || colors.success,
    error: g('--color-error') || colors.error,
    text: g('--color-text') || colors.text,
    textMuted: g('--color-text-muted') || colors.textMuted,
    border: g('--color-border') || colors.border,
  };
}

function resetGame(): void {
  const mid = Math.floor(GRID_SIZE / 2);
  snake = [
    { x: mid, y: mid },
    { x: mid - 1, y: mid },
    { x: mid - 2, y: mid },
  ];
  direction = 'RIGHT';
  nextDirection = 'RIGHT';
  score = 0;
  placeFood();
}

function placeFood(): void {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  const free: Point[] = [];
  for (let x = 0; x < GRID_SIZE; x++) {
    for (let y = 0; y < GRID_SIZE; y++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return; // board full — player wins effectively
  food = free[Math.floor(Math.random() * free.length)];
}

function tickInterval(): number {
  return Math.max(MIN_SPEED, BASE_SPEED - (snake.length - 3) * SPEED_DECREMENT);
}

// ---------------------------------------------------------------------------
// Game logic
// ---------------------------------------------------------------------------

function step(): void {
  // Apply queued direction
  direction = nextDirection;

  const head = snake[0];
  let nx = head.x;
  let ny = head.y;

  switch (direction) {
    case 'UP':    ny--; break;
    case 'DOWN':  ny++; break;
    case 'LEFT':  nx--; break;
    case 'RIGHT': nx++; break;
  }

  // Wall collision
  if (nx < 0 || ny < 0 || nx >= GRID_SIZE || ny >= GRID_SIZE) {
    gameOver();
    return;
  }

  // Self collision (skip tail that will move away unless we grow)
  const ate = nx === food.x && ny === food.y;
  for (let i = 0; i < snake.length - (ate ? 0 : 1); i++) {
    if (snake[i].x === nx && snake[i].y === ny) {
      gameOver();
      return;
    }
  }

  // Move
  snake.unshift({ x: nx, y: ny });

  if (ate) {
    score += 10;
    if (score > highScore) {
      highScore = score;
      saveHighScore(highScore);
    }
    placeFood();
  } else {
    snake.pop();
  }
}

function gameOver(): void {
  state = 'GAME_OVER';
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function drawGrid(): void {
  if (!ctx) return;
  ctx.strokeStyle = colors.border + '40'; // subtle alpha
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= GRID_SIZE; i++) {
    const pos = i * cellSize;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, GRID_SIZE * cellSize);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(GRID_SIZE * cellSize, pos);
    ctx.stroke();
  }
}

function drawSnake(): void {
  if (!ctx) return;
  const len = snake.length;
  for (let i = len - 1; i >= 0; i--) {
    const seg = snake[i];
    const t = 1 - i / Math.max(len, 1);
    // Interpolate from primary (tail) to primaryLight (head)
    ctx.fillStyle = i === 0 ? colors.primaryLight : lerpColor(colors.primary, colors.primaryLight, t * 0.6);

    const padding = 1;
    const x = seg.x * cellSize + padding;
    const y = seg.y * cellSize + padding;
    const size = cellSize - padding * 2;
    const radius = i === 0 ? size * 0.35 : size * 0.25;

    roundRect(ctx, x, y, size, size, radius);
    ctx.fill();

    // Head glow
    if (i === 0) {
      ctx.shadowColor = colors.primaryLight;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Eyes
      drawEyes(seg, size, x, y);
    }
  }
}

function drawEyes(_head: Point, size: number, hx: number, hy: number): void {
  if (!ctx) return;
  const eyeR = size * 0.1;
  const pupilR = eyeR * 0.55;

  let e1x = 0, e1y = 0, e2x = 0, e2y = 0;
  const offset = size * 0.25;
  const fwd = size * 0.2;

  switch (direction) {
    case 'RIGHT':
      e1x = hx + size - fwd; e1y = hy + offset;
      e2x = hx + size - fwd; e2y = hy + size - offset;
      break;
    case 'LEFT':
      e1x = hx + fwd; e1y = hy + offset;
      e2x = hx + fwd; e2y = hy + size - offset;
      break;
    case 'UP':
      e1x = hx + offset; e1y = hy + fwd;
      e2x = hx + size - offset; e2y = hy + fwd;
      break;
    case 'DOWN':
      e1x = hx + offset; e1y = hy + size - fwd;
      e2x = hx + size - offset; e2y = hy + size - fwd;
      break;
  }

  // White part
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(e1x, e1y, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(e2x, e2y, eyeR, 0, Math.PI * 2);
  ctx.fill();

  // Pupil
  ctx.fillStyle = '#121212';
  ctx.beginPath();
  ctx.arc(e1x, e1y, pupilR, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(e2x, e2y, pupilR, 0, Math.PI * 2);
  ctx.fill();
}

function drawFood(): void {
  if (!ctx) return;
  const x = food.x * cellSize + cellSize / 2;
  const y = food.y * cellSize + cellSize / 2;
  const r = cellSize * 0.38;

  // Glow
  ctx.shadowColor = colors.accent;
  ctx.shadowBlur = 12;
  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Highlight
  ctx.fillStyle = colors.accentLight;
  ctx.beginPath();
  ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.35, 0, Math.PI * 2);
  ctx.fill();
}

function drawHUD(): void {
  if (!ctx || !canvas) return;
  const w = canvas.width;

  ctx.font = `bold 14px Outfit, system-ui, sans-serif`;
  ctx.textBaseline = 'top';

  // Score
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'left';
  ctx.fillText(`Pontos: ${score}`, 8, 8);

  // High score
  ctx.fillStyle = colors.textMuted;
  ctx.textAlign = 'right';
  ctx.fillText(`Recorde: ${highScore}`, w - 8, 8);
}

function drawOverlay(title: string, subtitle: string, showBtn: boolean): void {
  if (!ctx || !canvas) return;
  const w = canvas.width;
  const h = canvas.height;

  // Dim background
  ctx.fillStyle = 'rgba(18, 18, 18, 0.78)';
  ctx.fillRect(0, 0, w, h);

  // Title
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 28px Outfit, system-ui, sans-serif`;
  ctx.fillText(title, w / 2, h * 0.36);

  // Subtitle
  ctx.fillStyle = colors.textMuted;
  ctx.font = `16px Outfit, system-ui, sans-serif`;
  ctx.fillText(subtitle, w / 2, h * 0.48);

  if (showBtn) {
    // Draw a play button
    const btnW = 180;
    const btnH = 44;
    const bx = (w - btnW) / 2;
    const by = h * 0.58;

    ctx.fillStyle = colors.primary;
    ctx.shadowColor = colors.primaryLight;
    ctx.shadowBlur = 14;
    roundRect(ctx, bx, by, btnW, btnH, 10);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#fff';
    ctx.font = `bold 16px Outfit, system-ui, sans-serif`;
    ctx.fillText('Jogar', w / 2, by + btnH / 2);
  }
}

// ---------------------------------------------------------------------------
// Canvas helpers
// ---------------------------------------------------------------------------

function roundRect(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.arcTo(x + w, y, x + w, y + r, r);
  c.lineTo(x + w, y + h - r);
  c.arcTo(x + w, y + h, x + w - r, y + h, r);
  c.lineTo(x + r, y + h);
  c.arcTo(x, y + h, x, y + h - r, r);
  c.lineTo(x, y + r);
  c.arcTo(x, y, x + r, y, r);
  c.closePath();
}

/** Very simple hex lerp for color interpolation */
function lerpColor(a: string, b: string, t: number): string {
  const pa = parseHex(a);
  const pb = parseHex(b);
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function parseHex(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.substring(0, 2), 16),
    parseInt(h.substring(2, 4), 16),
    parseInt(h.substring(4, 6), 16),
  ];
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------

function render(): void {
  if (!ctx || !canvas) return;
  const w = canvas.width;
  const h = canvas.height;

  // Clear
  ctx.fillStyle = colors.bgSecondary;
  ctx.fillRect(0, 0, w, h);

  drawGrid();

  if (state === 'START') {
    // Draw a static snake in the center for decoration
    drawSnake();
    drawFood();
    drawOverlay('🐍 Cobrinha', 'Pressione qualquer tecla ou toque para iniciar', true);
  } else if (state === 'PLAYING') {
    drawSnake();
    drawFood();
    drawHUD();
  } else if (state === 'GAME_OVER') {
    drawSnake();
    drawFood();
    drawOverlay(`Fim de Jogo — ${score} pts`, `Recorde: ${highScore}`, true);
  }
}

function loop(time: number): void {
  animationId = requestAnimationFrame(loop);

  if (state === 'PLAYING') {
    const interval = tickInterval();
    if (time - lastTick >= interval) {
      step();
      lastTick = time;
    }
  }

  render();
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

function opposites(a: Direction, b: Direction): boolean {
  return (
    (a === 'UP' && b === 'DOWN') ||
    (a === 'DOWN' && b === 'UP') ||
    (a === 'LEFT' && b === 'RIGHT') ||
    (a === 'RIGHT' && b === 'LEFT')
  );
}

function startPlaying(): void {
  if (state !== 'PLAYING') {
    resetGame();
    state = 'PLAYING';
    lastTick = performance.now();
  }
}

function setupInput(): void {
  // Keyboard
  handleKeyDown = (e: KeyboardEvent) => {
    if (state === 'START' || state === 'GAME_OVER') {
      // Any key starts / restarts
      startPlaying();
      // Still process the direction if it's an arrow/wasd
    }

    let newDir: Direction | null = null;
    switch (e.key) {
      case 'ArrowUp':    case 'w': case 'W': newDir = 'UP';    break;
      case 'ArrowDown':  case 's': case 'S': newDir = 'DOWN';  break;
      case 'ArrowLeft':  case 'a': case 'A': newDir = 'LEFT';  break;
      case 'ArrowRight': case 'd': case 'D': newDir = 'RIGHT'; break;
    }

    if (newDir && !opposites(newDir, direction)) {
      nextDirection = newDir;
    }

    // Prevent page scroll on arrow keys
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
  };
  document.addEventListener('keydown', handleKeyDown);

  // Touch
  handleTouchStart = (e: TouchEvent) => {
    if (e.touches.length > 0) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }
  };

  handleTouchEnd = (e: TouchEvent) => {
    if (e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;

    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    // Only register swipe if distance is significant
    const minSwipe = 20;

    if (state === 'START' || state === 'GAME_OVER') {
      // Tap to start (short distance)
      if (absDx < minSwipe && absDy < minSwipe) {
        startPlaying();
        return;
      }
      startPlaying();
    }

    if (absDx < minSwipe && absDy < minSwipe) return; // too small

    let newDir: Direction | null = null;
    if (absDx > absDy) {
      newDir = dx > 0 ? 'RIGHT' : 'LEFT';
    } else {
      newDir = dy > 0 ? 'DOWN' : 'UP';
    }

    if (newDir && !opposites(newDir, direction)) {
      nextDirection = newDir;
    }
  };

  if (canvas) {
    canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
    canvas.addEventListener('touchend', handleTouchEnd, { passive: true });
  }
}

// ---------------------------------------------------------------------------
// Sizing
// ---------------------------------------------------------------------------

function sizeCanvas(): void {
  if (!canvas || !containerRef) return;

  const wrapper = canvas.parentElement;
  if (!wrapper) return;

  const maxDim = Math.min(wrapper.clientWidth, wrapper.clientHeight);
  const dim = Math.floor(maxDim / GRID_SIZE) * GRID_SIZE; // snap to grid
  cellSize = dim / GRID_SIZE;

  canvas.width = dim;
  canvas.height = dim;
  canvas.style.width = `${dim}px`;
  canvas.style.height = `${dim}px`;
}

// ---------------------------------------------------------------------------
// Game module
// ---------------------------------------------------------------------------

const game: GameModule = {
  id: 'snake',
  name: 'Cobrinha',
  description: 'Coma, cresca e sobreviva neste classico arcade!',
  icon: '🐍',
  difficulty: 'medium',

  init(container: HTMLElement) {
    containerRef = container;
    resolveColors(container);
    highScore = loadHighScore();

    // -- Inject HTML --
    const styleTag = document.createElement('style');
    styleTag.textContent = `
      .snake-wrapper {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
        min-height: 0;
        gap: var(--space-4);
        padding: var(--space-4);
        box-sizing: border-box;
        user-select: none;
        -webkit-user-select: none;
        touch-action: none;
      }
      .snake-canvas-area {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        flex: 1 1 auto;
        min-height: 0;
        max-width: var(--game-max-width, 800px);
        aspect-ratio: 1 / 1;
        max-height: 80vh;
      }
      .snake-canvas {
        border-radius: var(--radius-md);
        border: 2px solid var(--color-border);
        box-shadow: 0 0 20px rgba(62, 207, 142, 0.15);
        display: block;
        image-rendering: pixelated;
      }
      .snake-controls-hint {
        font-family: var(--font-ui);
        font-size: var(--text-sm);
        color: var(--color-text-muted);
        text-align: center;
      }
    `;
    container.appendChild(styleTag);

    const wrapper = document.createElement('div');
    wrapper.className = 'snake-wrapper';

    const canvasArea = document.createElement('div');
    canvasArea.className = 'snake-canvas-area';

    canvas = document.createElement('canvas');
    canvas.className = 'snake-canvas';
    canvasArea.appendChild(canvas);

    const hint = document.createElement('div');
    hint.className = 'snake-controls-hint';
    hint.textContent = '← ↑ ↓ → ou WASD para mover • Deslize no celular';

    wrapper.appendChild(canvasArea);
    wrapper.appendChild(hint);
    container.appendChild(wrapper);

    ctx = canvas.getContext('2d');

    // Init state
    state = 'START';
    resetGame();
    sizeCanvas();

    // Resize handling
    resizeObserver = new ResizeObserver(() => {
      sizeCanvas();
    });
    resizeObserver.observe(canvasArea);

    // Input
    setupInput();

    // Start loop
    animationId = requestAnimationFrame(loop);
  },

  destroy() {
    // Cancel animation
    if (animationId !== null) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }

    // Remove event listeners
    if (handleKeyDown) {
      document.removeEventListener('keydown', handleKeyDown);
      handleKeyDown = null;
    }
    if (canvas && handleTouchStart) {
      canvas.removeEventListener('touchstart', handleTouchStart);
      handleTouchStart = null;
    }
    if (canvas && handleTouchEnd) {
      canvas.removeEventListener('touchend', handleTouchEnd);
      handleTouchEnd = null;
    }

    // Disconnect observer
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }

    // Clear refs
    canvas = null;
    ctx = null;
    containerRef = null;
  },
};

registerGame(game);
export default game;
