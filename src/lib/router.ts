export type Route =
  | 'home'
  | 'publications'
  | 'announcements'
  | 'public-notices'
  | 'projects'
  | 'about'
  | 'council'
  | 'structure'
  | 'committees'
  | 'sittings'
  | 'resolutions'
  | 'news'
  | 'documents'
  | 'reports'
  | 'events'
  | 'services'
  | 'galleries'
  | `gallery-${string}`
  | 'admin'
  | 'reset-password'
  | `publication-${string}`
  | `announcement-${string}`
  | `sitting-${string}`
  | `resolution-${string}`
  | `news-${string}`
  | `event-${string}`
  | `service-${string}`
  | `report-${string}`
  | 'not-found';

const LIST_ROUTES = [
  'publications',
  'announcements',
  'public-notices',
  'projects',
  'about',
  'council',
  'structure',
  'committees',
  'sittings',
  'resolutions',
  'news',
  'documents',
  'reports',
  'events',
  'services',
  'galleries',
] as const;

// Route prefix in the hash -> clean URL base path.
const DETAIL_ROUTES: [string, string][] = [
  ['publication-', 'publications'],
  ['announcement-', 'announcements'],
  ['sitting-', 'sittings'],
  ['resolution-', 'resolutions'],
  ['news-', 'news'],
  ['event-', 'events'],
  ['service-', 'services'],
  ['gallery-', 'galleries'],
  ['report-', 'reports'],
];

/** Clean, crawlable path for a route (e.g. announcement-<id> -> /announcements/<id>). */
export function routeToPath(route: Route): string {
  if (route === 'home' || route === 'not-found') return '/';
  if (route === 'admin') return '/admin';
  if (route === 'reset-password') return '/reset-password';
  if ((LIST_ROUTES as readonly string[]).includes(route)) return `/${route}`;
  for (const [prefix, base] of DETAIL_ROUTES) {
    if (route.startsWith(prefix)) {
      return `/${base}/${encodeURIComponent(route.slice(prefix.length))}`;
    }
  }
  return '/';
}

export function pathToRoute(pathname: string): Route {
  let path = pathname || '/';
  try {
    path = decodeURIComponent(path);
  } catch {
    // Keep the raw path if it is not valid percent-encoding.
  }
  path = path.replace(/\/+$/, '');
  if (!path || path === '/index.html') return 'home';
  const segments = path.split('/').filter(Boolean);
  if (segments.length === 1) {
    if (segments[0] === 'admin') return 'admin';
    if (segments[0] === 'reset-password') return 'reset-password';
    if ((LIST_ROUTES as readonly string[]).includes(segments[0])) return segments[0] as Route;
    return 'not-found';
  }
  if (segments.length === 2) {
    const [base, id] = segments;
    if (!id) return 'not-found';
    const detail = DETAIL_ROUTES.find(([, routeBase]) => routeBase === base);
    if (detail) return `${detail[0]}${id}` as Route;
  }
  return 'not-found';
}

/** Parses a legacy hash route (e.g. "#/announcement-<id>"). */
export function routeFromHash(rawHash: string): Route {
  const hash = rawHash.replace(/^#\/?/, '').split('?')[0].replace(/\/+$/, '');
  if (hash === '' || hash === 'home') return 'home';
  if (hash === 'admin') return 'admin';
  if (hash === 'reset-password') return 'reset-password';
  if ((LIST_ROUTES as readonly string[]).includes(hash)) return hash as Route;
  for (const [prefix] of DETAIL_ROUTES) {
    if (hash.startsWith(prefix)) return hash as Route;
  }
  return 'not-found';
}

export function currentRoute(): Route {
  const pathname = window.location.pathname;
  if (pathname && pathname !== '/' && pathname !== '/index.html') {
    const fromPath = pathToRoute(pathname);
    if (fromPath !== 'not-found') return fromPath;
  }
  if (window.location.hash) {
    const fromHash = routeFromHash(window.location.hash);
    if (fromHash !== 'not-found') return fromHash;
  }
  return pathToRoute(pathname);
}

export function navigate(route: Route, options: { replace?: boolean } = {}) {
  const path = routeToPath(route);
  try {
    if (options.replace) window.history.replaceState({}, '', path);
    else window.history.pushState({}, '', path);
  } catch {
    window.location.hash = `#${route}`;
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/** Navigates a stored/configured internal link ("#/about", "/about", ...). */
export function navigateHref(href: string): void {
  const trimmed = href.trim();
  const hashIndex = trimmed.indexOf('#');
  if (hashIndex >= 0) {
    const fromHash = routeFromHash(trimmed.slice(hashIndex));
    if (fromHash !== 'not-found') {
      navigate(fromHash);
      return;
    }
  }
  const path = (hashIndex >= 0 ? trimmed.slice(hashIndex + 1) : trimmed).split('?')[0];
  if (path.startsWith('/')) {
    const fromPath = pathToRoute(path);
    if (fromPath !== 'not-found') {
      navigate(fromPath);
      return;
    }
  }
  // Unknown internal link: fall back to the legacy hash behaviour.
  window.location.hash = trimmed.startsWith('#') ? trimmed : `#/${trimmed.replace(/^\/+/, '')}`;
}
