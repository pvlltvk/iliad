import type { ViewContext } from '../context.ts';
import type { Source, SourceKind } from '../data/types.ts';
import { h } from '../dom.ts';
import { RISE, WIPE, revealOnScroll } from '../motion.ts';
import { t } from '../i18n.ts';
import { characterAppears, filterCharacter } from '../spoiler.ts';
import { nameText, spoilerPlaceholder, text } from './shared.ts';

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

function withStop(text: string): string {
  return /[.!?…]$/.test(text) ? text : `${text}.`;
}

export function renderAbout(container: HTMLElement, ctx: ViewContext): void {
  const { lang, dataset, book } = ctx;
  const sources = [...dataset.sources].sort(
    (a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.title.localeCompare(b.title),
  );

  const images = dataset.characters.map((character) => {
    const image = character.image;
    const name = h('strong', {}, nameText(character, lang));
    const item = (...children: (HTMLElement | string)[]) => h('li', { testid: `credits-image-${character.id}`, class: 'credit' }, name, ': ', ...children);
    if (!characterAppears(character, book)) return item(spoilerPlaceholder(lang, character.firstBook, 'spoiler.appears'));
    if (!filterCharacter(character, book).visible.image) {
      return item(spoilerPlaceholder(lang, Math.max(image.book, character.firstBook)), ' ', withStop(image.credit), ' ', image.license);
    }
    const title = text(image.title, lang);
    title.textContent = withStop(title.textContent ?? '');
    return item(
      title,
      ' ',
      withStop(image.credit),
      ' ',
      h('a', { href: image.sourceUrl, rel: 'noopener', target: '_blank' }, image.license),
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

  revealOnScroll([...container.querySelectorAll('.about-view > h1, .about-view > p')], { step: 90 });
  revealOnScroll([...container.querySelectorAll('.about-view > h2')], { reveal: WIPE });
  for (const list of container.querySelectorAll('.credits')) revealOnScroll([...list.children], { reveal: RISE, step: 28, delay: 150 });
}
