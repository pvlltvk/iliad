import type { Book, Character, CharacterImage, Place, Relation, Tagged, TextItem } from './data/types.ts';

export type HiddenKind = 'epithet' | 'role' | 'moment' | 'fate' | 'quote' | 'image';

export interface Hidden {
  kind: HiddenKind;
  /** The book in which the hidden item becomes visible. */
  book: Book;
}

export type VisibleCharacter = Omit<Character, 'fate' | 'image'> & {
  fate?: TextItem;
  image?: CharacterImage;
};

export interface FilteredCharacter {
  visible: VisibleCharacter;
  hidden: Hidden[];
}

export interface FilteredPlace {
  place: Place;
  /** True when no mention is visible yet; character links do not count. */
  dimmed: boolean;
  /** Books (ascending, unique) in which the currently hidden mentions are revealed. */
  hiddenMentionBooks: Book[];
}

/** `n` is the last book the reader has finished (1–24). Book-0 items are always visible. */
export function isVisible(item: Tagged, n: number): boolean {
  return item.book <= n;
}

export function characterAppears(character: Character, n: number): boolean {
  return character.firstBook <= n;
}

/**
 * Items with book > n are moved to `hidden`. If the character has not appeared yet
 * (firstBook > n), every item is hidden, including book-0 background, and each hidden
 * entry reports `book = max(item.book, firstBook)`.
 */
export function filterCharacter(character: Character, n: number): FilteredCharacter {
  const appeared = characterAppears(character, n);
  const hidden: Hidden[] = [];
  const revealAt = (item: Tagged): Book => Math.max(item.book, character.firstBook);
  const shown = (item: Tagged): boolean => appeared && isVisible(item, n);

  const keep = <T extends Tagged>(items: T[], kind: HiddenKind): T[] =>
    items.filter((item) => {
      if (shown(item)) return true;
      hidden.push({ kind, book: revealAt(item) });
      return false;
    });

  const keepOne = <T extends Tagged>(item: T, kind: HiddenKind): T | undefined => {
    if (shown(item)) return item;
    hidden.push({ kind, book: revealAt(item) });
    return undefined;
  };

  const { fate, image, ...rest } = character;
  const visible: VisibleCharacter = {
    ...rest,
    epithets: keep(character.epithets, 'epithet'),
    role: keep(character.role, 'role'),
    moments: keep(character.moments, 'moment'),
    quotes: keep(character.quotes, 'quote'),
  };
  const visibleFate = keepOne(fate, 'fate');
  const visibleImage = keepOne(image, 'image');
  if (visibleFate) visible.fate = visibleFate;
  if (visibleImage) visible.image = visibleImage;

  return { visible, hidden };
}

function firstBooks(characters: Character[]): Map<string, Book> {
  return new Map(characters.map((character) => [character.id, character.firstBook]));
}

/** A relation is visible when its book and the firstBook of both endpoints are all ≤ n. Unknown endpoints hide it. */
export function filterRelations(relations: Relation[], characters: Character[], n: number): Relation[] {
  const appearsAt = firstBooks(characters);
  return relations.filter((relation) => {
    const from = appearsAt.get(relation.from);
    const to = appearsAt.get(relation.to);
    return from !== undefined && to !== undefined && Math.max(relation.book, from, to) <= n;
  });
}

/**
 * Every place is returned, in input order. `place.mentions` keeps only visible mentions;
 * `place.characters` keeps only links that are visible and whose character has appeared.
 */
export function filterPlaces(places: Place[], characters: Character[], n: number): FilteredPlace[] {
  const appearsAt = firstBooks(characters);
  return places.map((place) => {
    const mentions = place.mentions.filter((mention) => isVisible(mention, n));
    const hiddenMentionBooks = [...new Set(place.mentions.filter((mention) => !isVisible(mention, n)).map((mention) => mention.book))].sort((a, b) => a - b);
    const links = place.characters.filter((link) => {
      const firstBook = appearsAt.get(link.id);
      return firstBook !== undefined && Math.max(link.book, firstBook) <= n;
    });
    return {
      place: { ...place, mentions, characters: links },
      dimmed: mentions.length === 0,
      hiddenMentionBooks,
    };
  });
}
