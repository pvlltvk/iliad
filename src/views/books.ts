import type { ViewContext } from '../context.ts';
import type { BookEntry } from '../data/types.ts';
import booksData from '../../data/books.json';
import { bookLabel } from '../books.ts';
import { h } from '../dom.ts';
import { nameText, bookLetterMark, text, ui, unreviewedBadge } from './shared.ts';

const books = booksData as BookEntry[];

function chips(ctx: ViewContext, entry: BookEntry, kind: 'characters' | 'places'): HTMLElement | null {
  const { lang, dataset } = ctx;
  const links = (kind === 'characters' ? entry.characters : entry.places).flatMap((id) => {
    const target = kind === 'characters' ? dataset.characters.find((c) => c.id === id) : dataset.places.find((p) => p.id === id);
    if (!target) return [];
    const path = kind === 'characters' ? 'characters' : 'map';
    return [
      h(
        'li',
        {},
        h(
          'a',
          { class: `chip chip--${kind}`, href: `#/${lang}/${path}/${id}`, testid: `book-${kind}-${entry.book}-${id}` },
          nameText(target, lang),
        ),
      ),
    ];
  });
  if (links.length === 0) return null;
  const labelId = `book-${entry.book}-${kind}`;
  return h(
    'div',
    { class: 'book__links' },
    h('h3', { id: labelId }, ui(lang, `books.${kind}`)),
    h('ul', { class: 'chips', 'aria-labelledby': labelId }, links),
  );
}

function entryHeading(ctx: ViewContext, n: number): HTMLElement {
  return h('h2', { class: 'book__label' }, bookLetterMark(n), bookLabel(ctx.lang, n));
}

function unlocked(ctx: ViewContext, entry: BookEntry): HTMLElement {
  const { lang, book } = ctx;
  const current = entry.book === book;
  return h(
    'li',
    {
      class: current ? 'book book--current' : 'book',
      'aria-current': current ? 'location' : undefined,
      testid: `book-entry-${entry.book}`,
    },
    h(
      'header',
      { class: 'book__head' },
      entryHeading(ctx, entry.book),
      current ? h('p', { class: 'book__here' }, ui(lang, 'books.current')) : null,
    ),
    h(
      'div',
      { class: 'book__body' },
      h('p', { class: 'book__title-grc', lang: 'grc', testid: `book-title-grc-${entry.book}` }, entry.title.grc),
      h('p', { class: 'book__title', testid: `book-title-${entry.book}` }, text(entry.title, lang)),
      h('p', { class: 'book__summary', testid: `book-summary-${entry.book}` }, text(entry.summary, lang)),
      chips(ctx, entry, 'characters'),
      chips(ctx, entry, 'places'),
    ),
  );
}

function locked(ctx: ViewContext, n: number): HTMLElement {
  return h(
    'li',
    { class: 'book book--locked', testid: `book-locked-${n}` },
    h('header', { class: 'book__head' }, entryHeading(ctx, n)),
    h('p', { class: 'book__locked' }, ui(ctx.lang, 'books.locked')),
  );
}

export function renderBooks(container: HTMLElement, ctx: ViewContext): void {
  const { lang, book, dataset } = ctx;
  const entries = [...books].sort((a, b) => a.book - b.book);

  container.replaceChildren(
    h(
      'header',
      { class: 'page-header' },
      h('h1', {}, ui(lang, 'nav.books'), ' ', unreviewedBadge(lang, dataset.meta.reviewed)),
      h('p', { class: 'page-intro' }, ui(lang, 'books.intro')),
    ),
    h(
      'ol',
      { class: 'books', testid: 'books' },
      entries.map((entry) => (entry.book <= book ? unlocked(ctx, entry) : locked(ctx, entry.book))),
    ),
  );
}
