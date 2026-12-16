import { isLang, type Lang } from './lang.ts';

export type Route =
  | { view: 'home'; lang: Lang }
  | { view: 'characters'; lang: Lang }
  | { view: 'profile'; lang: Lang; id: string }
  | { view: 'graph'; lang: Lang }
  | { view: 'map'; lang: Lang; place?: string }
  | { view: 'books'; lang: Lang }
  | { view: 'about'; lang: Lang }
  | { view: 'not-found'; lang: Lang };

export type Resolution = { route: Route } | { redirect: string };

const SIMPLE_VIEWS = ['characters', 'graph', 'map', 'books', 'about'] as const;
type SimpleView = (typeof SIMPLE_VIEWS)[number];

function isSimpleView(value: string): value is SimpleView {
  return (SIMPLE_VIEWS as readonly string[]).includes(value);
}

function decodeSegments(path: string): string[] | null {
  try {
    return path === '' ? [] : path.split('/').map(decodeURIComponent);
  } catch {
    return null;
  }
}

export function resolveHash(hash: string, fallbackLang: Lang): Resolution {
  const path = hash.replace(/^#\/?/, '');
  const segments = decodeSegments(path);
  if (segments === null) {
    const rawLang = path.split('/')[0] ?? '';
    return { route: { view: 'not-found', lang: isLang(rawLang) ? rawLang : fallbackLang } };
  }

  if (segments.length === 0) return { redirect: toHash({ view: 'home', lang: fallbackLang }) };

  const [langSegment, view, id, ...rest] = segments;
  if (!isLang(langSegment)) return { route: { view: 'not-found', lang: fallbackLang } };
  const lang = langSegment;

  if (view === undefined || view === '') return { route: { view: 'home', lang } };
  if (rest.length > 0) return { route: { view: 'not-found', lang } };

  if (view === 'characters' && id !== undefined && id !== '') {
    return { route: { view: 'profile', lang, id } };
  }
  if (view === 'map' && id !== undefined && id !== '') {
    return { route: { view: 'map', lang, place: id } };
  }
  if (id === undefined && isSimpleView(view)) return { route: { view, lang } };
  return { route: { view: 'not-found', lang } };
}

export function toHash(route: Route): string {
  switch (route.view) {
    case 'home':
      return `#/${route.lang}`;
    case 'profile':
      return `#/${route.lang}/characters/${encodeURIComponent(route.id)}`;
    case 'map':
      return route.place ? `#/${route.lang}/map/${encodeURIComponent(route.place)}` : `#/${route.lang}/map`;
    case 'not-found':
      return `#/${route.lang}/characters`;
    default:
      return `#/${route.lang}/${route.view}`;
  }
}

export function withLang(route: Route, lang: Lang): string {
  return toHash({ ...route, lang });
}
