import { openBookModal } from './components/bookModal.ts';
import { renderHeader } from './components/header.ts';
import type { ViewContext } from './context.ts';
import type { Dataset } from './data/types.ts';
import { h } from './dom.ts';
import { t } from './i18n.ts';
import { isLang, type Lang } from './lang.ts';
import { resolveHash, type Route } from './router.ts';
import { createStore, readLang, resolveLang } from './state.ts';
import { renderCharacters } from './views/characters.ts';
import { renderNotFound } from './views/notFound.ts';
import { renderPlaceholder } from './views/placeholder.ts';
import { renderProfile } from './views/profile.ts';
import './styles/fonts.ts';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/characters.css';
import './styles/profile.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app element missing');

const header = h('header', { class: 'site-header' });
const main = h('main', { id: 'view' });
const footer = h('footer', { class: 'site-footer' });
app.replaceChildren(header, main, footer);

const store = createStore(localStorage, resolveLang(null, readLang(localStorage), navigator.languages));
let dataset: Dataset | null = null;
let currentRoute: Route | null = null;
let modal: HTMLElement | null = null;

function sameScreen(a: Route | null, b: Route): boolean {
  if (!a || a.view !== b.view) return false;
  if (a.view === 'profile' && b.view === 'profile') return a.id === b.id;
  return true;
}

function renderView(route: Route, ctx: ViewContext): void {
  switch (route.view) {
    case 'characters':
      renderCharacters(main, ctx);
      break;
    case 'profile':
      renderProfile(main, ctx, route.id);
      break;
    case 'not-found':
      renderNotFound(main, route.lang);
      break;
    default:
      renderPlaceholder(main, t(route.lang, `nav.${route.view}`));
  }
}

function renderFooter(lang: Lang): void {
  footer.replaceChildren(
    h('div', { class: 'meander meander--dark', 'aria-hidden': 'true' }),
    h('p', {}, h('span', { lang: 'grc' }, 'μῆνιν ἄειδε θεὰ'), ' · ', h('a', { href: `#/${lang}/about` }, t(lang, 'nav.about'))),
  );
}

function render(route: Route): void {
  const keepScroll = sameScreen(currentRoute, route);
  const scrollY = window.scrollY;
  currentRoute = route;

  const { lang } = route;
  document.documentElement.lang = lang;
  document.title = `${t(lang, 'site.title')} · Ἰλιάς`;
  renderHeader(header, route, lang, store);
  renderFooter(lang);

  const book = store.get().book;
  if (route.view === 'not-found') {
    renderNotFound(main, lang);
  } else if (book === null) {
    main.replaceChildren();
    if (!modal) modal = openBookModal(lang, store);
  } else if (dataset) {
    renderView(route, { route, lang, book, dataset, store });
  }

  window.scrollTo(0, keepScroll ? scrollY : 0);
}

function currentResolution(): Route | null {
  const resolution = resolveHash(location.hash, store.get().lang);
  if ('redirect' in resolution) {
    location.replace(resolution.redirect);
    return null;
  }
  return resolution.route;
}

function onHashChange(): void {
  const route = currentResolution();
  if (!route) return;
  if (isLang(route.lang) && route.view !== 'not-found') store.setLang(route.lang);
  render(route);
}

store.subscribe((state, previous) => {
  if (state.book !== previous.book) {
    modal?.remove();
    modal = null;
    if (currentRoute) render(currentRoute);
  }
});

window.addEventListener('hashchange', onHashChange);

import('./data/load.vite.ts').then((module) => {
  dataset = module.dataset;
  if (currentRoute) render(currentRoute);
});

onHashChange();
