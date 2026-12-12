import { langFromBrowser, type Lang } from './lang.ts';
import { resolveHash, type Route } from './router.ts';
import { renderNotFound } from './views/notFound.ts';
import { renderPlaceholder } from './views/placeholder.ts';
import './styles/fonts.ts';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app element missing');

const header = document.createElement('header');
header.className = 'site-header';
const main = document.createElement('main');
main.id = 'view';
app.replaceChildren(header, main);

function renderHeader(route: Route): void {
  const nav = document.createElement('nav');
  for (const view of ['characters', 'graph', 'map', 'about'] as const) {
    const link = document.createElement('a');
    link.href = `#/${route.lang}/${view}`;
    link.textContent = view;
    nav.append(link);
  }
  header.replaceChildren(nav);
}

function render(route: Route): void {
  document.documentElement.lang = route.lang;
  renderHeader(route);
  switch (route.view) {
    case 'not-found':
      renderNotFound(main, route.lang);
      break;
    case 'profile':
      renderPlaceholder(main, route.id);
      break;
    default:
      renderPlaceholder(main, route.view);
  }
}

function onHashChange(): void {
  const fallback: Lang = langFromBrowser(navigator.languages);
  const resolution = resolveHash(location.hash, fallback);
  if ('redirect' in resolution) {
    location.replace(resolution.redirect);
    return;
  }
  render(resolution.route);
}

window.addEventListener('hashchange', onHashChange);
onHashChange();
