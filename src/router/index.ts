type RouteHandler = (params: Record<string, string>) => void;

interface Route {
  pattern: RegExp;
  keys: string[];
  handler: RouteHandler;
}

const routes: Route[] = [];

export function addRoute(path: string, handler: RouteHandler): void {
  const keys: string[] = [];
  const pattern = path.replace(/:(\w+)/g, (_match, key) => {
    keys.push(key);
    return '([^/]+)';
  });
  routes.push({
    pattern: new RegExp(`^${pattern}$`),
    keys,
    handler,
  });
}

export function navigate(path: string): void {
  window.location.hash = path;
}

export function getCurrentPath(): string {
  return window.location.hash.slice(1) || '/';
}

function matchRoute(path: string): void {
  for (const route of routes) {
    const match = path.match(route.pattern);
    if (match) {
      const params: Record<string, string> = {};
      route.keys.forEach((key, i) => {
        params[key] = match[i + 1];
      });
      route.handler(params);
      return;
    }
  }
  // fallback to home
  navigate('/');
}

export function initRouter(): void {
  window.addEventListener('hashchange', () => {
    matchRoute(getCurrentPath());
  });

  // initial route
  matchRoute(getCurrentPath());
}
