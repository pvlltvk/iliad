import { bookLabel, bookLetter } from '../books.ts';
import { h } from '../dom.ts';
import { band } from '../ornament.ts';
import { t } from '../i18n.ts';
import { LANGS, type Lang } from '../lang.ts';
import { placeNavInk } from '../motion.ts';
import { withLang, type Route } from '../router.ts';
import { FINISHED, type Store } from '../state.ts';

const NAV = [
  ['characters', 'nav.characters'],
  ['books', 'nav.books'],
  ['graph', 'nav.graph'],
  ['map', 'nav.map'],
  ['about', 'nav.about'],
] as const;

function isCurrent(route: Route, view: string): boolean {
  return route.view === view || (view === 'characters' && route.view === 'profile');
}

export function renderHeader(container: HTMLElement, route: Route, lang: Lang, store: Store): void {
  const book = store.get().book;

  const nav = h(
    'nav',
    { class: 'site-nav', 'aria-label': t(lang, 'site.title') },
    NAV.map(([view, key]) =>
      h('a', { href: `#/${lang}/${view}`, 'aria-current': isCurrent(route, view) ? 'page' : undefined, testid: `nav-${view}` }, t(lang, key)),
    ),
  );
  const ink = h('span', { class: 'site-nav__ink', 'aria-hidden': 'true' });
  nav.append(ink);

  const langSwitch = h(
    'div',
    { class: 'lang-switch', role: 'group', 'aria-label': t(lang, 'lang.label') },
    LANGS.map((code) =>
      h(
        'a',
        {
          href: withLang(route, code),
          lang: code,
          hreflang: code,
          title: t(code, `lang.${code}`),
          'aria-current': code === lang ? 'true' : undefined,
          testid: `lang-${code}`,
        },
        code,
      ),
    ),
  );

  const select = h(
    'select',
    {
      testid: 'book-select',
      'aria-label': t(lang, 'book.change'),
      onchange: (event: Event) => store.setBook(Number((event.target as HTMLSelectElement).value)),
    },
    Array.from({ length: FINISHED }, (_, i) => {
      const n = i + 1;
      const label = n === FINISHED ? `${bookLabel(lang, n)} · ${t(lang, 'book.finished')}` : bookLabel(lang, n);
      return h('option', { value: n, selected: n === book }, label);
    }),
  );

  const controls = h(
    'div',
    { class: 'site-controls' },
    book === null
      ? null
      : h(
          'label',
          { class: 'book-select' },
          h('span', {}, t(lang, 'book.progress')),
          select,
          h('span', { class: 'book-chip', lang: 'grc', 'aria-hidden': 'true', testid: 'book-chip' }, bookLetter(book)),
          h('span', { class: 'book-select__current', 'aria-hidden': 'true', testid: 'book-current' }, bookLabel(lang, book)),
        ),
    langSwitch,
  );

  const brand = h(
    'a',
    { class: 'site-brand', href: `#/${lang}`, 'aria-current': route.view === 'home' ? 'page' : undefined },
    h('span', { class: 'site-brand__title' }, t(lang, 'site.title')),
    h('span', { class: 'site-brand__grc', lang: 'grc' }, 'Ἰλιάς'),
  );

  container.replaceChildren(
    h('div', { class: 'site-header__bar' }, brand, nav, controls),
    band('meander-saltire', 'band--header-key'),
  );
  placeNavInk(nav, ink);
}
