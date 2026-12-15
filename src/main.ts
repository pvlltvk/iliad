import { openBookModal } from './components/bookModal.ts';
import { renderHeader } from './components/header.ts';
import type { ViewContext } from './context.ts';
import type { Dataset } from './data/types.ts';
import { h } from './dom.ts';
import { t } from './i18n.ts';
import { isLang, type Lang } from './lang.ts';
import { prefersReducedMotion, resetMotion } from './motion.ts';
import { resolveHash, type Route } from './router.ts';
import { createStore, readLang, resolveLang } from './state.ts';
import { band, installOrnaments } from './ornament.ts';
import { renderAbout } from './views/about.ts';
import { renderCharacters } from './views/characters.ts';
import { renderHome } from './views/home.ts';
import { renderNotFound } from './views/notFound.ts';
import { renderProfile } from './views/profile.ts';
import './styles/fonts.ts';
import './styles/base.css';
import './styles/ornament.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/characters.css';
import './styles/profile.css';
import './styles/graph.css';
import './styles/map.css';
import './styles/home.css';
import './styles/books.css';

installOrnaments();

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
let cleanup: (() => void) | null = null;
let renderToken = 0;

function sameScreen(a: Route | null, b: Route): boolean {
  if (!a || a.view !== b.view) return false;
  if (a.view === 'profile' && b.view === 'profile') return a.id === b.id;
  return true;
}

function adopt(result: Promise<() => void>, token: number): void {
  result
    .then((dispose) => {
      if (token === renderToken) cleanup = dispose;
      else dispose();
    })
    .catch(() => {
      if (token === renderToken) renderNotFound(main, store.get().lang);
    });
}

async function lazyRender<M>(token: number, loading: Promise<M>, run: (module: M) => Promise<() => void>): Promise<() => void> {
  const module = await loading;
  return token === renderToken ? run(module) : () => {};
}

function renderView(route: Route, ctx: ViewContext, token: number): void {
  switch (route.view) {
    case 'map':
      if (route.place && !ctx.dataset.places.some((place) => place.id === route.place)) {
        renderNotFound(main, ctx.lang);
        break;
      }
      adopt(lazyRender(token, import('./views/map.ts'), (module) => module.renderMap(main, ctx, route.place)), token);
      break;
    case 'books':
      adopt(lazyRender(token, import('./views/books.ts'), async (module) => (module.renderBooks(main, ctx), () => {})), token);
      break;
    case 'graph':
      adopt(lazyRender(token, import('./views/graph.ts'), (module) => module.renderGraph(main, ctx)), token);
      break;
    case 'characters':
      renderCharacters(main, ctx);
      break;
    case 'profile':
      renderProfile(main, ctx, route.id);
      break;
    case 'about':
      renderAbout(main, ctx);
      break;
    case 'not-found':
      renderNotFound(main, route.lang);
      break;
  }
}

function renderFooter(lang: Lang): void {
  footer.replaceChildren(
    band('tongues', 'band--footer'),
    h('p', {}, h('span', { lang: 'grc' }, 'μῆνιν ἄειδε θεὰ'), ' · ', h('a', { href: `#/${lang}/about` }, t(lang, 'nav.about'))),
  );
}

function render(route: Route): void {
  const keepScroll = sameScreen(currentRoute, route);
  const scrollY = window.scrollY;
  currentRoute = route;
  const token = ++renderToken;
  cleanup?.();
  cleanup = null;
  resetMotion();

  const { lang } = route;
  document.documentElement.lang = lang;
  document.title = `${t(lang, 'site.title')} · Ἰλιάς`;
  renderHeader(header, route, lang, store);
  renderFooter(lang);

  const book = store.get().book;
  if (route.view === 'not-found') {
    renderNotFound(main, lang);
  } else if (route.view === 'home') {
    renderHome(main, lang, book ?? 0);
    if (book === null && !modal) modal = openBookModal(lang, store);
  } else {
    if (book === null && !modal) modal = openBookModal(lang, store);
    if (book === null && route.view !== 'books') main.replaceChildren();
    else if (dataset) renderView(route, { route, lang, book: book ?? 0, dataset, store }, token);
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
  const previous = currentRoute;
  if (previous && !sameScreen(previous, route) && previous.view !== route.view && 'startViewTransition' in document && !prefersReducedMotion()) {
    const root = document.documentElement;
    root.classList.add('is-transitioning');
    const transition = document.startViewTransition(() => render(route));
    const done = () => root.classList.remove('is-transitioning');
    transition.finished.then(done, done);
    transition.updateCallbackDone.catch(() => {});
  } else {
    render(route);
  }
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
