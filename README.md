# MiniPlay Arcade

**Plataforma web de mini-jogos arcade, jogaveis direto no navegador -- sem download, sem cadastro.**

[**Jogar agora**](https://gabrielbdzz.github.io/miniplay-arcade/)

---

## Sobre o projeto

MiniPlay Arcade reune 5 jogos classicos em uma Single Page Application leve e responsiva. Tudo roda no navegador com zero dependencias de runtime -- apenas HTML, CSS e TypeScript compilado pelo Vite.

## Funcionalidades

- **SPA com roteamento proprio** -- navegacao entre paginas sem recarregamento, usando History API
- **Design responsivo** -- layout adaptavel a qualquer tela, de celulares a monitores widescreen
- **Tema escuro nativo** -- interface dark por padrao, confortavel para longas sessoes de jogo
- **PWA (Progressive Web App)** -- instalavel no dispositivo com manifest.json e icones dedicados
- **SEO otimizado** -- Open Graph, JSON-LD estruturado, sitemap.xml e robots.txt
- **Deploy automatizado** -- CI/CD via GitHub Actions para GitHub Pages

## Jogos

| Jogo | Descricao |
|------|-----------|
| **Tic Tac Toe** | Jogo da velha classico contra outro jogador |
| **Memory Game** | Jogo da memoria com pares de cartas para encontrar |
| **Snake** | Controle a cobra, colete comida e cresca sem colidir |
| **Whack-a-Mole** | Acerte as toupeiras antes que elas sumam |
| **2048** | Deslize os blocos e combine numeros ate chegar ao 2048 |

## Stack tecnologica

- **Vite 8** -- bundler e dev server ultrarapido
- **TypeScript 6** -- tipagem estatica em todo o projeto
- **Vanilla (sem frameworks)** -- zero dependencias de runtime, componentes escritos em TS puro
- **GitHub Actions** -- pipeline de CI/CD para deploy automatico
- **GitHub Pages** -- hospedagem estatica gratuita

## Como rodar localmente

**Pre-requisitos:** Node.js 18+ e npm.

```bash
# Clonar o repositorio
git clone https://github.com/GabrielBDZZ/miniplay-arcade.git
cd miniplay-arcade

# Instalar dependencias
npm install

# Servidor de desenvolvimento (com hot reload)
npm run dev

# Build de producao
npm run build

# Previsualizar o build
npm run preview
```

## Estrutura do projeto

```
miniplay-arcade/
├── public/                  # Arquivos estaticos (favicon, manifest, sitemap, robots)
├── src/
│   ├── assets/              # Recursos visuais
│   ├── components/          # Componentes compartilhados (navbar, home, game-page)
│   ├── games/               # Cada jogo em seu proprio diretorio
│   │   ├── 2048/
│   │   ├── memory-game/
│   │   ├── snake/
│   │   ├── tic-tac-toe/
│   │   └── whack-a-mole/
│   ├── router/              # SPA router customizado
│   ├── styles/              # Tokens de design, reset e estilos de componentes
│   ├── main.ts              # Ponto de entrada da aplicacao
│   └── seo.ts               # Configuracao de SEO (Open Graph, JSON-LD)
├── .github/workflows/
│   └── deploy.yml           # Pipeline de deploy automatico para GitHub Pages
├── index.html
├── tsconfig.json
├── vite.config.ts
└── package.json
```

## Deploy

O deploy e feito automaticamente via **GitHub Actions**. A cada push na branch `main`, o workflow em `.github/workflows/deploy.yml` executa o build e publica o resultado no **GitHub Pages**.

URL de producao: [https://gabrielbdzz.github.io/miniplay-arcade/](https://gabrielbdzz.github.io/miniplay-arcade/)

## Construido 100% por IA

Este projeto foi desenvolvido **inteiramente por Claude (IA da Anthropic)**, de forma 100% autonoma. Gabriel concebeu a ideia e Claude executou tudo -- sem intervencao humana no codigo.

O escopo do trabalho autonomo inclui:

- **Arquitetura do projeto** -- estrutura de pastas, configuracao do Vite e TypeScript
- **Design system completo** -- tokens de cor, tipografia, espacamento e componentes base
- **Todos os 5 jogos** -- logica, renderizacao e interatividade de cada mini-jogo
- **Componentes da aplicacao** -- navbar, pagina inicial, pagina de jogo, roteamento SPA
- **SEO e acessibilidade** -- Open Graph, JSON-LD, sitemap, robots.txt
- **Pipeline de CI/CD** -- workflow do GitHub Actions para deploy automatizado
- **Deploy em producao** -- configuracao completa do GitHub Pages

Da concepcao a entrega final, cada linha de codigo, cada decisao de arquitetura e cada pixel de design foi produzido autonomamente pela inteligencia artificial.

## Licenca

Este projeto esta licenciado sob a [MIT License](LICENSE).
