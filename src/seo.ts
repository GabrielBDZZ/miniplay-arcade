const SITE_NAME = 'MiniPlay Arcade';
const DEFAULT_DESCRIPTION =
  'Jogue mini-jogos arcade direto no navegador! Tic Tac Toe, Memory Game, Snake, Whack-a-Mole, 2048 e mais. Sem download, sem cadastro.';

interface SEOData {
  title: string;
  description: string;
}

function setMeta(name: string, content: string): void {
  const attr = name.startsWith('og:') || name.startsWith('twitter:') ? 'property' : 'name';
  // OG uses property, twitter can use either — normalize to property for og:
  let el = document.querySelector<HTMLMetaElement>(
    `meta[${attr}="${name}"], meta[name="${name}"], meta[property="${name}"]`
  );
  if (el) {
    el.setAttribute('content', content);
  } else {
    el = document.createElement('meta');
    el.setAttribute(attr, name);
    el.setAttribute('content', content);
    document.head.appendChild(el);
  }
}

export function updateSEO({ title, description }: SEOData): void {
  const fullTitle = title === SITE_NAME ? `${title} — Mini-jogos Online Gratis` : `${title} | ${SITE_NAME}`;

  document.title = fullTitle;
  setMeta('description', description);
  setMeta('og:title', fullTitle);
  setMeta('og:description', description);
  setMeta('twitter:title', fullTitle);
  setMeta('twitter:description', description);
}

export function setSEOHome(): void {
  updateSEO({
    title: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
  });
}

export function setSEOGame(name: string, description: string): void {
  updateSEO({
    title: `${name} — Jogar Gratis`,
    description: `${description} Jogue ${name} online gratis no MiniPlay Arcade.`,
  });
}

export function setSEONotFound(): void {
  updateSEO({
    title: 'Jogo nao encontrado',
    description: 'O jogo que voce procura nao existe. Volte ao inicio e escolha outro mini-jogo.',
  });
}
