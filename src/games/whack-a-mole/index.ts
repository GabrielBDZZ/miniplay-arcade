import { registerGame } from '../registry';
import type { GameModule } from '../types';

/* ------------------------------------------------------------------ */
/*  State & cleanup handles                                           */
/* ------------------------------------------------------------------ */

let timers: number[] = [];
let listeners: Array<{ el: EventTarget; type: string; fn: EventListener }> = [];
let gameInterval: number | null = null;
let countdownInterval: number | null = null;
let moleTimeout: number | null = null;
let containerRef: HTMLElement | null = null;

// Game state
let score = 0;
let combo = 0;
let bestCombo = 0;
let timeLeft = 30;
let highScore = 0;
let isPlaying = false;
let activeMole: number | null = null;
let moleVisible = false;
let particles: Array<{ el: HTMLElement; timer: number }> = [];

const HIGH_SCORE_KEY = 'miniplay-whack-a-mole-highscore';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function addListener(el: EventTarget, type: string, fn: EventListener) {
  el.addEventListener(type, fn);
  listeners.push({ el, type, fn });
}

function clearAllTimers() {
  timers.forEach(t => clearTimeout(t));
  timers = [];
  if (gameInterval !== null) { clearInterval(gameInterval); gameInterval = null; }
  if (countdownInterval !== null) { clearInterval(countdownInterval); countdownInterval = null; }
  if (moleTimeout !== null) { clearTimeout(moleTimeout); moleTimeout = null; }
  particles.forEach(p => {
    clearTimeout(p.timer);
    p.el.remove();
  });
  particles = [];
}

function removeAllListeners() {
  listeners.forEach(({ el, type, fn }) => el.removeEventListener(type, fn));
  listeners = [];
}

function loadHighScore(): number {
  try { return parseInt(localStorage.getItem(HIGH_SCORE_KEY) || '0', 10) || 0; }
  catch { return 0; }
}

function saveHighScore(s: number) {
  try { localStorage.setItem(HIGH_SCORE_KEY, String(s)); }
  catch { /* ignore */ }
}

/* ------------------------------------------------------------------ */
/*  CSS                                                                */
/* ------------------------------------------------------------------ */

const STYLES = `
  .wam-wrapper {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 100%;
    padding: var(--space-4);
    font-family: var(--font-ui);
    color: var(--color-text);
    user-select: none;
    -webkit-user-select: none;
  }

  /* ---- HUD ---- */
  .wam-hud {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    max-width: 400px;
    margin-bottom: var(--space-4);
    gap: var(--space-4);
  }
  .wam-hud-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    background: var(--color-bg-card);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: var(--space-2) var(--space-4);
    min-width: 80px;
  }
  .wam-hud-label {
    font-size: var(--text-xs);
    font-family: var(--font-mono);
    color: var(--color-text-muted);
    text-transform: uppercase;
    letter-spacing: var(--tracking-wide);
  }
  .wam-hud-value {
    font-size: var(--text-2xl);
    font-weight: var(--font-bold);
    font-family: var(--font-mono);
    line-height: 1.2;
  }
  .wam-hud-value.time {
    color: var(--color-accent);
  }
  .wam-hud-value.score {
    color: var(--color-success);
  }
  .wam-hud-value.combo {
    color: var(--color-secondary);
  }

  .wam-time-warning .wam-hud-value.time {
    color: var(--color-error);
    animation: wam-pulse 0.5s ease-in-out infinite;
  }

  /* ---- Grid ---- */
  .wam-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--space-3);
    max-width: 400px;
    width: 100%;
    aspect-ratio: 1;
  }

  .wam-hole {
    position: relative;
    background: var(--color-bg-secondary);
    border: 2px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
    cursor: pointer;
    aspect-ratio: 1;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    transition: border-color var(--transition-fast);
  }
  .wam-hole:hover {
    border-color: var(--color-border-hover);
  }
  .wam-hole:active {
    transform: scale(0.97);
  }

  /* Dirt mound at bottom */
  .wam-dirt {
    position: absolute;
    bottom: 0;
    left: -5%;
    right: -5%;
    height: 35%;
    background: radial-gradient(ellipse at center bottom, #5c3d1e 0%, #3d2812 60%, transparent 100%);
    border-radius: 50% 50% 0 0;
    z-index: 2;
    pointer-events: none;
  }

  /* Mole character */
  .wam-mole {
    position: absolute;
    bottom: 0;
    left: 50%;
    transform: translateX(-50%) translateY(100%);
    font-size: clamp(2rem, 6vw, 3.5rem);
    z-index: 1;
    transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
    line-height: 1;
    filter: drop-shadow(0 2px 4px rgba(0,0,0,0.4));
    pointer-events: none;
  }
  .wam-mole.visible {
    transform: translateX(-50%) translateY(20%);
  }
  .wam-mole.whacked {
    transform: translateX(-50%) translateY(20%) rotate(20deg) scale(0.8);
    filter: drop-shadow(0 2px 4px rgba(0,0,0,0.4)) brightness(1.5);
    transition: transform 0.15s ease-out, filter 0.15s ease-out;
  }

  /* Miss flash */
  .wam-hole.miss-flash {
    background: rgba(239, 68, 68, 0.15);
    transition: background 0.1s ease;
  }

  /* ---- Particles / Bonk ---- */
  .wam-bonk {
    position: absolute;
    z-index: 10;
    font-weight: var(--font-semibold);
    font-size: var(--text-lg);
    color: var(--color-brand);
    pointer-events: none;
    animation: wam-bonk-rise 0.6s ease-out forwards;
    text-shadow: 0 0 8px rgba(62, 207, 142, 0.6);
    font-family: var(--font-ui);
  }

  .wam-star {
    position: absolute;
    z-index: 10;
    pointer-events: none;
    animation: wam-star-burst 0.5s ease-out forwards;
    font-size: var(--text-sm);
  }

  /* ---- Screens ---- */
  .wam-screen {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    min-height: 100%;
    padding: var(--space-8);
  }
  .wam-title {
    font-size: var(--text-4xl);
    font-weight: var(--font-semibold);
    margin-bottom: var(--space-2);
    background: linear-gradient(135deg, var(--color-brand), var(--color-primary-light));
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }
  .wam-subtitle {
    font-size: var(--text-lg);
    color: var(--color-text-muted);
    margin-bottom: var(--space-8);
    max-width: 320px;
    line-height: var(--leading-relaxed);
  }
  .wam-icon-big {
    font-size: 4rem;
    margin-bottom: var(--space-4);
    animation: wam-bounce 1.5s ease-in-out infinite;
  }
  .wam-btn {
    padding: var(--space-3) var(--space-8);
    border: none;
    border-radius: var(--radius-md);
    font-size: var(--text-lg);
    font-weight: var(--font-semibold);
    font-family: var(--font-ui);
    cursor: pointer;
    color: #111;
    background: linear-gradient(135deg, var(--color-brand), var(--color-brand-accent));
    box-shadow: var(--shadow-glow-primary);
    transition: transform var(--transition-fast), box-shadow var(--transition-fast);
  }
  .wam-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 0 30px rgba(62, 207, 142, 0.4);
  }
  .wam-btn:active {
    transform: translateY(0) scale(0.97);
  }

  /* Game over specifics */
  .wam-final-score {
    font-size: var(--text-5xl);
    font-weight: var(--font-semibold);
    color: var(--color-brand);
    font-family: var(--font-mono);
    margin: var(--space-4) 0;
    text-shadow: 0 0 20px rgba(62, 207, 142, 0.4);
  }
  .wam-stats-row {
    display: flex;
    gap: var(--space-6);
    margin-bottom: var(--space-6);
  }
  .wam-stat {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .wam-stat-value {
    font-size: var(--text-2xl);
    font-weight: var(--font-bold);
    font-family: var(--font-mono);
    color: var(--color-secondary);
  }
  .wam-stat-label {
    font-size: var(--text-xs);
    font-family: var(--font-mono);
    color: var(--color-text-muted);
    text-transform: uppercase;
    letter-spacing: var(--tracking-wide);
    margin-top: var(--space-1);
  }
  .wam-new-record {
    display: inline-block;
    padding: var(--space-1) var(--space-3);
    background: rgba(62, 207, 142, 0.15);
    border: 1px solid var(--color-brand);
    border-radius: var(--radius-full);
    color: var(--color-brand);
    font-size: var(--text-sm);
    font-weight: var(--font-semibold);
    margin-bottom: var(--space-4);
    animation: wam-pulse 1s ease-in-out infinite;
  }
  .wam-highscore-line {
    font-size: var(--text-sm);
    color: var(--color-text-muted);
    margin-bottom: var(--space-6);
  }

  /* ---- Animations ---- */
  @keyframes wam-bounce {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-10px); }
  }
  @keyframes wam-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }
  @keyframes wam-bonk-rise {
    0% { opacity: 1; transform: translateY(0) scale(1); }
    100% { opacity: 0; transform: translateY(-50px) scale(1.3); }
  }
  @keyframes wam-star-burst {
    0% { opacity: 1; transform: translate(0, 0) scale(1); }
    100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(0.3); }
  }
  @keyframes wam-shake {
    0%, 100% { transform: translateX(0); }
    20% { transform: translateX(-3px); }
    40% { transform: translateX(3px); }
    60% { transform: translateX(-2px); }
    80% { transform: translateX(2px); }
  }
`;

/* ------------------------------------------------------------------ */
/*  Rendering                                                          */
/* ------------------------------------------------------------------ */

function injectStyles(container: HTMLElement) {
  const style = document.createElement('style');
  style.textContent = STYLES;
  container.appendChild(style);
}

function renderStartScreen(container: HTMLElement) {
  highScore = loadHighScore();
  container.innerHTML = '';
  injectStyles(container);

  const screen = document.createElement('div');
  screen.className = 'wam-screen';
  screen.innerHTML = `
    <div class="wam-icon-big">🔨</div>
    <div class="wam-title">Acerte a Toupeira</div>
    <div class="wam-subtitle">Reflexos rapidos! Acerte as toupeiras antes que sumam. Quanto mais rapido, maior o combo!</div>
    ${highScore > 0 ? `<div class="wam-highscore-line">Recorde: ${highScore} pts</div>` : ''}
    <button class="wam-btn" id="wam-start-btn">Jogar</button>
  `;
  container.appendChild(screen);

  const btn = screen.querySelector('#wam-start-btn') as HTMLButtonElement;
  addListener(btn, 'click', () => startGame(container));
}

function renderGameScreen(container: HTMLElement) {
  container.innerHTML = '';
  injectStyles(container);

  const wrapper = document.createElement('div');
  wrapper.className = 'wam-wrapper';
  wrapper.id = 'wam-wrapper';

  // HUD
  const hud = document.createElement('div');
  hud.className = 'wam-hud';
  hud.innerHTML = `
    <div class="wam-hud-item">
      <span class="wam-hud-label">Tempo</span>
      <span class="wam-hud-value time" id="wam-time">${timeLeft}</span>
    </div>
    <div class="wam-hud-item">
      <span class="wam-hud-label">Pontos</span>
      <span class="wam-hud-value score" id="wam-score">${score}</span>
    </div>
    <div class="wam-hud-item">
      <span class="wam-hud-label">Combo</span>
      <span class="wam-hud-value combo" id="wam-combo">x${combo}</span>
    </div>
  `;
  wrapper.appendChild(hud);

  // Grid
  const grid = document.createElement('div');
  grid.className = 'wam-grid';
  grid.id = 'wam-grid';

  for (let i = 0; i < 9; i++) {
    const hole = document.createElement('div');
    hole.className = 'wam-hole';
    hole.dataset.index = String(i);

    const mole = document.createElement('div');
    mole.className = 'wam-mole';
    mole.textContent = getMoleEmoji();
    mole.id = `wam-mole-${i}`;

    const dirt = document.createElement('div');
    dirt.className = 'wam-dirt';

    hole.appendChild(mole);
    hole.appendChild(dirt);
    grid.appendChild(hole);

    addListener(hole, 'click', () => handleHoleClick(i, hole));
  }

  wrapper.appendChild(grid);
  container.appendChild(wrapper);
}

function renderGameOverScreen(container: HTMLElement) {
  const isNewRecord = score > highScore;
  if (isNewRecord) {
    highScore = score;
    saveHighScore(highScore);
  }

  container.innerHTML = '';
  injectStyles(container);

  const screen = document.createElement('div');
  screen.className = 'wam-screen';
  screen.innerHTML = `
    <div class="wam-icon-big">${isNewRecord ? '🏆' : '⏰'}</div>
    <div class="wam-title">${isNewRecord ? 'Novo Recorde!' : 'Tempo Esgotado!'}</div>
    ${isNewRecord ? '<div class="wam-new-record">NOVO RECORDE!</div>' : ''}
    <div class="wam-final-score">${score}</div>
    <div class="wam-stats-row">
      <div class="wam-stat">
        <span class="wam-stat-value">x${bestCombo}</span>
        <span class="wam-stat-label">Melhor Combo</span>
      </div>
      <div class="wam-stat">
        <span class="wam-stat-value">${highScore}</span>
        <span class="wam-stat-label">Recorde</span>
      </div>
    </div>
    <button class="wam-btn" id="wam-restart-btn">Jogar Novamente</button>
  `;
  container.appendChild(screen);

  const btn = screen.querySelector('#wam-restart-btn') as HTMLButtonElement;
  addListener(btn, 'click', () => startGame(container));
}

/* ------------------------------------------------------------------ */
/*  Game logic                                                         */
/* ------------------------------------------------------------------ */

function getMoleEmoji(): string {
  // Variety of mole-like critters
  const moles = ['🐹', '🐿️', '🦔'];
  return moles[Math.floor(Math.random() * moles.length)];
}

function getScoreForCombo(c: number): number {
  // Base 10, +5 per consecutive combo level
  return 10 + Math.max(0, c - 1) * 5;
}

function getDifficulty(): { showTime: number; hideTime: number } {
  // As time decreases, moles show for less time and gap shrinks
  const elapsed = 30 - timeLeft;
  const progress = elapsed / 30; // 0 -> 1

  // Show time: 1200ms down to 500ms
  const showTime = Math.max(500, 1200 - progress * 700);
  // Gap between moles: 800ms down to 300ms
  const hideTime = Math.max(300, 800 - progress * 500);

  return { showTime, hideTime };
}

function showMole() {
  if (!isPlaying || !containerRef) return;

  const grid = containerRef.querySelector('#wam-grid');
  if (!grid) return;

  // Pick a random hole that isn't the current one
  let next: number;
  do {
    next = Math.floor(Math.random() * 9);
  } while (next === activeMole);

  activeMole = next;
  moleVisible = true;

  const moleEl = containerRef.querySelector(`#wam-mole-${next}`) as HTMLElement;
  if (!moleEl) return;

  // Randomize the mole emoji each time
  moleEl.textContent = getMoleEmoji();
  moleEl.classList.remove('whacked');
  moleEl.classList.add('visible');

  const { showTime, hideTime } = getDifficulty();

  // Auto-hide after showTime
  moleTimeout = window.setTimeout(() => {
    hideMole(next);

    // If mole hid on its own, reset combo
    if (moleVisible && activeMole === next) {
      combo = 0;
      updateHUD();
    }

    // Schedule next mole after a gap
    moleTimeout = window.setTimeout(() => {
      showMole();
    }, hideTime);
    timers.push(moleTimeout);
  }, showTime);
  timers.push(moleTimeout);
}

function hideMole(index: number) {
  if (!containerRef) return;
  const moleEl = containerRef.querySelector(`#wam-mole-${index}`) as HTMLElement;
  if (moleEl) {
    moleEl.classList.remove('visible', 'whacked');
  }
  if (activeMole === index) {
    moleVisible = false;
  }
}

function handleHoleClick(index: number, holeEl: HTMLElement) {
  if (!isPlaying) return;

  if (activeMole === index && moleVisible) {
    // HIT!
    const moleEl = containerRef?.querySelector(`#wam-mole-${index}`) as HTMLElement;
    if (moleEl) {
      moleEl.classList.add('whacked');
    }

    combo++;
    if (combo > bestCombo) bestCombo = combo;

    const points = getScoreForCombo(combo);
    score += points;

    moleVisible = false;

    // Show bonk text
    spawnBonk(holeEl, points, combo);
    // Show star particles
    spawnStars(holeEl);

    updateHUD();

    // Hide mole after brief whacked animation
    const hideTimer = window.setTimeout(() => {
      hideMole(index);

      // Show next mole quickly on successful hit
      const { hideTime } = getDifficulty();
      moleTimeout = window.setTimeout(() => {
        showMole();
      }, Math.max(200, hideTime * 0.6));
      timers.push(moleTimeout);
    }, 200);
    timers.push(hideTimer);

    // Clear the auto-hide timeout since we already handled it
    if (moleTimeout !== null) {
      clearTimeout(moleTimeout);
    }

  } else {
    // MISS
    combo = 0;
    updateHUD();

    holeEl.classList.add('miss-flash');
    const t = window.setTimeout(() => {
      holeEl.classList.remove('miss-flash');
    }, 200);
    timers.push(t);

    // Subtle shake
    holeEl.style.animation = 'wam-shake 0.3s ease';
    const t2 = window.setTimeout(() => {
      holeEl.style.animation = '';
    }, 300);
    timers.push(t2);
  }
}

function spawnBonk(holeEl: HTMLElement, points: number, currentCombo: number) {
  const bonk = document.createElement('div');
  bonk.className = 'wam-bonk';
  const comboText = currentCombo > 1 ? ` x${currentCombo}` : '';
  bonk.textContent = `+${points}${comboText}`;

  // Position relative to the hole
  const rect = holeEl.getBoundingClientRect();
  const containerRect = containerRef?.getBoundingClientRect();
  if (!containerRect) return;

  bonk.style.left = `${rect.left - containerRect.left + rect.width / 2 - 30}px`;
  bonk.style.top = `${rect.top - containerRect.top}px`;

  containerRef?.appendChild(bonk);

  const t = window.setTimeout(() => {
    bonk.remove();
  }, 650);
  particles.push({ el: bonk, timer: t });
}

function spawnStars(holeEl: HTMLElement) {
  const starEmojis = ['✨', '💥', '⭐'];
  const rect = holeEl.getBoundingClientRect();
  const containerRect = containerRef?.getBoundingClientRect();
  if (!containerRect) return;

  for (let i = 0; i < 4; i++) {
    const star = document.createElement('div');
    star.className = 'wam-star';
    star.textContent = starEmojis[Math.floor(Math.random() * starEmojis.length)];

    const angle = (Math.PI * 2 * i) / 4 + Math.random() * 0.5;
    const dist = 30 + Math.random() * 30;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;

    star.style.setProperty('--dx', `${dx}px`);
    star.style.setProperty('--dy', `${dy}px`);
    star.style.left = `${rect.left - containerRect.left + rect.width / 2}px`;
    star.style.top = `${rect.top - containerRect.top + rect.height / 2}px`;

    containerRef?.appendChild(star);

    const t = window.setTimeout(() => {
      star.remove();
    }, 550);
    particles.push({ el: star, timer: t });
  }
}

function updateHUD() {
  if (!containerRef) return;

  const timeEl = containerRef.querySelector('#wam-time');
  const scoreEl = containerRef.querySelector('#wam-score');
  const comboEl = containerRef.querySelector('#wam-combo');
  const wrapper = containerRef.querySelector('#wam-wrapper');

  if (timeEl) timeEl.textContent = String(timeLeft);
  if (scoreEl) scoreEl.textContent = String(score);
  if (comboEl) comboEl.textContent = `x${combo}`;

  // Time warning when <= 5 seconds
  if (wrapper) {
    if (timeLeft <= 5) {
      wrapper.classList.add('wam-time-warning');
    } else {
      wrapper.classList.remove('wam-time-warning');
    }
  }
}

function startGame(container: HTMLElement) {
  // Reset state
  clearAllTimers();
  removeAllListeners();

  score = 0;
  combo = 0;
  bestCombo = 0;
  timeLeft = 30;
  isPlaying = true;
  activeMole = null;
  moleVisible = false;
  containerRef = container;
  highScore = loadHighScore();

  renderGameScreen(container);

  // Countdown timer
  countdownInterval = window.setInterval(() => {
    timeLeft--;
    updateHUD();

    if (timeLeft <= 0) {
      endGame(container);
    }
  }, 1000);

  // Start spawning moles after a short delay
  const startTimer = window.setTimeout(() => {
    showMole();
  }, 600);
  timers.push(startTimer);
}

function endGame(container: HTMLElement) {
  isPlaying = false;
  clearAllTimers();
  removeAllListeners();

  // Brief pause before showing results
  const endTimer = window.setTimeout(() => {
    renderGameOverScreen(container);
  }, 500);
  timers.push(endTimer);
}

/* ------------------------------------------------------------------ */
/*  GameModule                                                         */
/* ------------------------------------------------------------------ */

const game: GameModule = {
  id: 'whack-a-mole',
  name: 'Acerte a Toupeira',
  description: 'Reflexos rapidos! Acerte as toupeiras antes que sumam!',
  icon: '🔨',
  difficulty: 'medium',

  init(container: HTMLElement) {
    containerRef = container;
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    renderStartScreen(container);
  },

  destroy() {
    isPlaying = false;
    clearAllTimers();
    removeAllListeners();
    if (containerRef) {
      containerRef.style.position = '';
      containerRef.style.overflow = '';
      containerRef.innerHTML = '';
      containerRef = null;
    }
    activeMole = null;
    moleVisible = false;
    score = 0;
    combo = 0;
    bestCombo = 0;
    timeLeft = 30;
  },
};

registerGame(game);
export default game;
