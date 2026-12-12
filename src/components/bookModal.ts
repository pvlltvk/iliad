import { bookLetter } from '../books.ts';
import { h } from '../dom.ts';
import { t } from '../i18n.ts';
import type { Lang } from '../lang.ts';
import { FINISHED, type Store } from '../state.ts';

export function openBookModal(lang: Lang, store: Store): HTMLElement {
  const titleId = 'book-modal-title';
  const choose = (book: number) => () => store.setBook(book);

  const grid = h(
    'div',
    { class: 'book-grid' },
    Array.from({ length: FINISHED }, (_, i) => {
      const n = i + 1;
      return h(
        'button',
        { type: 'button', testid: `book-option-${n}`, 'aria-label': t(lang, 'book.label', { n }), onclick: choose(n) },
        String(n),
        h('small', { lang: 'grc', 'aria-hidden': 'true' }, bookLetter(n)),
      );
    }),
  );

  const dialog = h(
    'div',
    { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, testid: 'book-modal' },
    h('div', { class: 'meander meander--dark', 'aria-hidden': 'true' }),
    h('h2', { id: titleId }, t(lang, 'modal.title')),
    h('p', {}, t(lang, 'modal.body')),
    grid,
    h(
      'button',
      { type: 'button', class: 'button button--wide', testid: 'book-option-finished', onclick: choose(FINISHED) },
      t(lang, 'modal.finished'),
    ),
  );

  const backdrop = h('div', { class: 'modal-backdrop' }, dialog);
  backdrop.addEventListener('keydown', (event) => trapFocus(event, dialog));
  document.body.append(backdrop);
  grid.querySelector('button')?.focus();
  return backdrop;
}

function trapFocus(event: KeyboardEvent, dialog: HTMLElement): void {
  if (event.key !== 'Tab') return;
  const focusable = dialog.querySelectorAll<HTMLElement>('button');
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
