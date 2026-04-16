import { getCurrentPath } from '../router';

export function renderNavbar(): string {
  return `
    <nav class="navbar">
      <a href="#/" class="navbar__logo">
        <span class="navbar__logo-icon">&#127918;</span>
        <span class="navbar__logo-text">MiniPlay Arcade</span>
      </a>
      <div class="navbar__nav">
        <a href="#/" class="navbar__link" data-nav="/">Jogos</a>
      </div>
    </nav>
  `;
}

export function updateActiveNav(): void {
  const path = getCurrentPath();
  document.querySelectorAll('.navbar__link').forEach(link => {
    const href = link.getAttribute('data-nav') || '';
    link.classList.toggle('navbar__link--active', path === href);
  });
}
