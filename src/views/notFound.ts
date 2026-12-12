import { h } from '../dom.ts';
import { t } from '../i18n.ts';
import type { Lang } from '../lang.ts';

export function renderNotFound(container: HTMLElement, lang: Lang): void {
  container.replaceChildren(
    h(
      'section',
      { class: 'not-found', testid: 'not-found' },
      h('h1', {}, t(lang, 'notFound.title')),
      h('p', {}, t(lang, 'notFound.body')),
      h('a', { href: `#/${lang}/characters` }, t(lang, 'notFound.back')),
    ),
  );
}
