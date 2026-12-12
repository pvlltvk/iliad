import type { ViewContext } from '../context.ts';
import type { Source, SourceKind } from '../data/types.ts';
import { h } from '../dom.ts';
import { pickL10n, t } from '../i18n.ts';
import { nameOf } from './shared.ts';

const KIND_ORDER: SourceKind[] = ['text', 'data', 'image', 'geo', 'tiles', 'font', 'library'];

function sourceItem(source: Source): HTMLElement {
  return h(
    'li',
    { testid: `credits-source-${source.id}`, class: `credit credit--${source.kind}` },
    h('a', { href: source.url, rel: 'noopener', target: '_blank' }, source.title),
    ' — ',
    source.author,
    '. ',
    h('span', { class: 'credit__license' }, source.license),
  );
}

export function renderAbout(container: HTMLElement, ctx: ViewContext): void {
  const { lang, dataset } = ctx;
  const sources = [...dataset.sources].sort(
    (a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.title.localeCompare(b.title),
  );
  const sourceTitle = new Map(dataset.sources.map((source) => [source.id, source.title]));

  const images = dataset.characters.map((character) => {
    const image = character.image;
    return h(
      'li',
      { testid: `credits-image-${character.id}`, class: 'credit' },
      h('strong', {}, nameOf(character, lang)),
      ': ',
      pickL10n(image.title, lang).text,
      '. ',
      image.credit,
      '. ',
      h('a', { href: image.sourceUrl, rel: 'noopener', target: '_blank' }, image.license),
      sourceTitle.has(image.sourceId) ? h('span', { class: 'credit__via' }, ` (${sourceTitle.get(image.sourceId)})`) : null,
    );
  });

  container.replaceChildren(
    h(
      'section',
      { class: 'about-view' },
      h('h1', {}, t(lang, 'about.title')),
      h('p', { class: 'page-intro' }, t(lang, 'about.intro')),
      dataset.meta.reviewed.el ? null : h('p', { class: 'about-review' }, t(lang, 'about.review')),
      h('h2', {}, t(lang, 'about.sources')),
      h('ul', { class: 'credits' }, sources.map(sourceItem)),
      h('h2', {}, t(lang, 'about.images')),
      h('ul', { class: 'credits' }, images),
    ),
  );
}
