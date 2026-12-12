import { t } from './i18n.ts';
import type { Lang } from './lang.ts';

const BOOK_LETTERS = 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ';

/** The traditional Greek letter of a book (Α = 1 … Ω = 24). */
export function bookLetter(book: number): string {
  return BOOK_LETTERS[book - 1] ?? '';
}

export function bookLabel(lang: Lang, book: number): string {
  return t(lang, 'book.label', { n: book });
}
