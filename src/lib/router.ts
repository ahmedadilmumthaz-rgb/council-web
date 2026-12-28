export type Route =
  | 'home'
  | 'publications'
  | 'announcements'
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
  | `publication-${string}`
  | `announcement-${string}`
  | `sitting-${string}`
  | `resolution-${string}`
  | `news-${string}`
  | `event-${string}`
  | `service-${string}`
  | 'not-found';

export function navigate(route: Route) {
  window.location.hash = `#${route}`;
}

export function currentRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '');

  if (hash === '' || hash === 'home') return 'home';
  if (hash === 'publications') return 'publications';
  if (hash === 'announcements') return 'announcements';
  if (hash === 'projects') return 'projects';
  if (hash === 'about') return 'about';
  if (hash === 'council') return 'council';
  if (hash === 'structure') return 'structure';
  if (hash === 'committees') return 'committees';
  if (hash === 'sittings') return 'sittings';
  if (hash === 'resolutions') return 'resolutions';
  if (hash === 'news') return 'news';
  if (hash === 'documents') return 'documents';
  if (hash === 'reports') return 'reports';
  if (hash === 'events') return 'events';
  if (hash === 'services') return 'services';
  if (hash === 'galleries') return 'galleries';
  if (hash.startsWith('gallery-')) {
    return `gallery-${hash.slice('gallery-'.length)}` as Route;
  }
  if (hash === 'admin') return 'admin';
  if (hash.startsWith('publication-')) {
    return `publication-${hash.slice('publication-'.length)}` as Route;
  }
  if (hash.startsWith('announcement-')) {
    return `announcement-${hash.slice('announcement-'.length)}` as Route;
  }
  if (hash.startsWith('sitting-')) {
    return `sitting-${hash.slice('sitting-'.length)}` as Route;
  }
  if (hash.startsWith('resolution-')) {
    return `resolution-${hash.slice('resolution-'.length)}` as Route;
  }
  if (hash.startsWith('news-')) {
    return `news-${hash.slice('news-'.length)}` as Route;
  }
  if (hash.startsWith('event-')) {
    return `event-${hash.slice('event-'.length)}` as Route;
  }
  if (hash.startsWith('service-')) {
    return `service-${hash.slice('service-'.length)}` as Route;
  }
  return 'not-found';
}
