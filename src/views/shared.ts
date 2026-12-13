import { bookLabel, bookLetter } from '../books.ts';
import type { Character, L10n, LocalizedName } from '../data/types.ts';
import { h } from '../dom.ts';
import { localizedSpan, pickL10n, resolveMessage, t, type MessageKey, type Params } from '../i18n.ts';
import type { Lang } from '../lang.ts';

export function text(value: Partial<L10n> | undefined, lang: Lang): HTMLSpanElement {
  return localizedSpan(pickL10n(value, lang), lang);
}

export function ui(lang: Lang, key: MessageKey, params?: Params): HTMLSpanElement {
  return localizedSpan(resolveMessage(lang, key, params), lang);
}

export function nameText(character: Pick<Character, 'name'>, lang: Lang): HTMLSpanElement {
  return text(character.name, lang);
}

export function nameOf(character: Pick<Character, 'name'>, lang: Lang): string {
  return pickL10n(character.name, lang).text;
}

export function greekName(name: LocalizedName): HTMLElement {
  return h('span', { class: 'name-grc', lang: 'grc', testid: 'name-grc' }, name.grc);
}

export function bookLetterMark(book: number): HTMLElement | null {
  const letter = bookLetter(book);
  return letter ? h('span', { class: 'book-letter', lang: 'grc', 'aria-hidden': 'true' }, letter) : null;
}

export function spoilerPlaceholder(lang: Lang, book: number, key: 'spoiler.revealed' | 'spoiler.appears' = 'spoiler.revealed'): HTMLElement {
  return h('p', { class: 'spoiler-placeholder', testid: 'spoiler-placeholder' }, ui(lang, key, { n: book }), bookLetterMark(book));
}

export function refLabel(lang: Lang, book: number, ref?: string): HTMLElement {
  return h('span', { class: 'ref' }, bookLetterMark(book), ref ? `${bookLabel(lang, book)} · ${ref}` : bookLabel(lang, book));
}

export function silhouette(side?: Character['side']): HTMLElement {
  return h('div', { class: side ? `silhouette silhouette--${side}` : 'silhouette', 'aria-hidden': 'true' });
}

export function portraitImage(src: string, alt: string, side: Character['side'], size: number, lazy = true): HTMLElement {
  const img = h('img', { src, alt, width: size, height: size, loading: lazy ? 'lazy' : undefined, decoding: 'async' });
  img.addEventListener('error', () => img.replaceWith(silhouette(side)), { once: true });
  return img;
}

export function unreviewedBadge(lang: Lang, reviewed: Record<Lang, boolean>): HTMLElement | null {
  if (lang !== 'el' || reviewed.el) return null;
  return h('span', { class: 'badge', testid: 'el-unreviewed-badge', title: t(lang, 'about.review') }, t(lang, 'badge.unreviewed'));
}
