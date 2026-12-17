export type RouteName =
  | 'home'
  | 'hobby'
  | 'match'
  | 'trials'
  | 'trial'
  | 'verdict'
  | 'log'
  | 'rent'
  | 'settings'
  | 'account'
  | 'notfound';

export interface Route {
  name: RouteName;
  /** First path parameter, such as a hobby or trial id. */
  id: string | null;
  query: URLSearchParams;
}

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '');
  const [path = '', search = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  const query = new URLSearchParams(search);
  const [first, second] = parts;
  switch (first) {
    case undefined:
      return { name: 'home', id: null, query };
    case 'hobby':
      return second ? { name: 'hobby', id: second, query } : { name: 'notfound', id: null, query };
    case 'match':
      return { name: 'match', id: null, query };
    case 'trials':
      return { name: 'trials', id: null, query };
    case 'trial':
      return second ? { name: 'trial', id: second, query } : { name: 'notfound', id: null, query };
    case 'verdict':
      return second ? { name: 'verdict', id: second, query } : { name: 'notfound', id: null, query };
    case 'log':
      return { name: 'log', id: second ?? null, query };
    case 'rent':
      return { name: 'rent', id: null, query };
    case 'settings':
      return { name: 'settings', id: null, query };
    case 'account':
      return { name: 'account', id: null, query };
    default:
      return { name: 'notfound', id: null, query };
  }
}

export function href(path: string): string {
  return `#${path}`;
}

export function go(path: string): void {
  window.location.hash = path;
}

export function currentRoute(): Route {
  return parseHash(window.location.hash);
}
