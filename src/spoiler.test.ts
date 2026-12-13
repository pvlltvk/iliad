import { describe, expect, it } from 'vitest';
import type { Character, CharacterImage, Place, Relation, RelationType, TextItem } from './data/types.ts';
import { dataset } from './data/load.vite.ts';
import { characterAppears, filterCharacter, filterPlaces, filterRelations, isVisible } from './spoiler.ts';
import type { Hidden, HiddenKind } from './spoiler.ts';

const BOOKS = Array.from({ length: 25 }, (_, i) => i);
const SEEDS = 200;
const RELATION_TYPES: RelationType[] = ['parent', 'spouse', 'sibling', 'friend', 'enemy', 'patron', 'killed'];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;

const int = (rng: Rng, min: number, max: number): number => min + Math.floor(rng() * (max - min + 1));
const pick = <T>(rng: Rng, items: readonly T[]): T => items[int(rng, 0, items.length - 1)] as T;

const text = { en: 'text', ru: 'текст', el: 'κείμενο' };

let counter = 0;
const refFor = (book: number): { book: number; ref?: string } =>
  book === 0 ? { book } : { book, ref: `${book}.${++counter}` };

const textItem = (book: number): TextItem => ({ ...refFor(book), text });

function makeImage(book: number): CharacterImage {
  return {
    ...refFor(book),
    file: 'x.jpg',
    title: text,
    sourceId: 'src',
    credit: 'credit',
    license: 'CC0',
    sourceUrl: 'https://example.org',
  };
}

function makeCharacter(id: string, firstBook: number, books: () => number): Character {
  const many = <T>(make: (book: number) => T, max: number): T[] =>
    Array.from({ length: books() % (max + 1) }, () => make(books()));
  return {
    id,
    side: 'achaean',
    name: { en: id, ru: id, el: id, grc: id },
    firstBook,
    epithets: many((book) => ({ ...refFor(book), grc: 'ε', text }), 3),
    role: many(textItem, 3),
    moments: many(textItem, 4),
    fate: textItem(books()),
    quotes: many((book) => ({ ...refFor(book), grc: 'q', en: 'q', ru: 'q', el: 'q' }), 3),
    image: makeImage(books()),
  };
}

interface World {
  characters: Character[];
  relations: Relation[];
  places: Place[];
}

function makeWorld(seed: number): World {
  const rng = mulberry32(seed);
  const itemBook = () => int(rng, 0, 24);
  const characters = Array.from({ length: int(rng, 1, 8) }, (_, i) =>
    makeCharacter(`c${i}`, int(rng, 1, 24), itemBook),
  );
  const endpoint = () => (rng() < 0.1 ? 'ghost' : pick(rng, characters).id);
  const relations: Relation[] = Array.from({ length: int(rng, 0, 10) }, (_, i) => ({
    ...refFor(itemBook()),
    id: `r${i}`,
    from: endpoint(),
    to: endpoint(),
    type: pick(rng, RELATION_TYPES),
  }));
  const places: Place[] = Array.from({ length: int(rng, 0, 6) }, (_, i) => ({
    id: `p${i}`,
    name: { en: 'p', ru: 'p', el: 'p', grc: 'p' },
    lat: 0,
    lon: 0,
    certainty: 'certain',
    kind: 'city',
    characters: Array.from({ length: int(rng, 0, 3) }, () => ({ ...refFor(itemBook()), id: pick(rng, characters).id })),
    mentions: Array.from({ length: int(rng, 0, 3) }, () => textItem(itemBook())),
  }));
  return { characters, relations, places };
}

const sortHidden = (hidden: Hidden[]): Hidden[] =>
  [...hidden].sort((a, b) => a.kind.localeCompare(b.kind) || a.book - b.book);

function expectedHidden(character: Character, n: number): Hidden[] {
  const appeared = character.firstBook <= n;
  const entries: Hidden[] = [];
  const consider = (kind: HiddenKind, item: { book: number }) => {
    if (!appeared || item.book > n) {
      entries.push({ kind, book: appeared ? item.book : Math.max(item.book, character.firstBook) });
    }
  };
  character.epithets.forEach((item) => consider('epithet', item));
  character.role.forEach((item) => consider('role', item));
  character.moments.forEach((item) => consider('moment', item));
  consider('fate', character.fate);
  character.quotes.forEach((item) => consider('quote', item));
  consider('image', character.image);
  return entries;
}

function expectedVisible(character: Character, n: number) {
  const appeared = character.firstBook <= n;
  const keep = <T extends { book: number }>(items: T[]): T[] => (appeared ? items.filter((i) => i.book <= n) : []);
  return {
    epithets: keep(character.epithets),
    role: keep(character.role),
    moments: keep(character.moments),
    quotes: keep(character.quotes),
    fate: keep([character.fate])[0],
    image: keep([character.image])[0],
  };
}

function expectNoSpoilers({ characters, relations, places }: World, n: number): void {
  const firstBooks = new Map(characters.map((c) => [c.id, c.firstBook]));
  const appeared = (id: string) => (firstBooks.get(id) ?? Infinity) <= n;

  for (const character of characters) {
    const { visible } = filterCharacter(character, n);
    const items = [
      ...visible.epithets,
      ...visible.role,
      ...visible.moments,
      ...visible.quotes,
      ...(visible.fate ? [visible.fate] : []),
      ...(visible.image ? [visible.image] : []),
    ];
    for (const item of items) expect(item.book, `${character.id} item at n=${n}`).toBeLessThanOrEqual(n);
    if (items.length > 0) expect(character.firstBook, `${character.id} at n=${n}`).toBeLessThanOrEqual(n);
  }

  for (const relation of filterRelations(relations, characters, n)) {
    expect(relation.book, `${relation.id} at n=${n}`).toBeLessThanOrEqual(n);
    expect(appeared(relation.from), `${relation.id} from at n=${n}`).toBe(true);
    expect(appeared(relation.to), `${relation.id} to at n=${n}`).toBe(true);
  }

  const filtered = filterPlaces(places, characters, n);
  expect(filtered.map((f) => f.place.id)).toEqual(places.map((p) => p.id));
  for (const { place, dimmed } of filtered) {
    for (const mention of place.mentions) expect(mention.book, `${place.id} mention at n=${n}`).toBeLessThanOrEqual(n);
    for (const link of place.characters) {
      expect(link.book, `${place.id} link at n=${n}`).toBeLessThanOrEqual(n);
      expect(appeared(link.id), `${place.id} link ${link.id} at n=${n}`).toBe(true);
    }
    expect(dimmed, `${place.id} dimmed at n=${n}`).toBe(place.mentions.length === 0);
  }
}

describe('spoiler filters: properties over random datasets', () => {
  const worlds = Array.from({ length: SEEDS }, (_, seed) => makeWorld(seed + 1));

  it('never reveals an item from a later book or a character who has not appeared', () => {
    worlds.forEach((world) => BOOKS.forEach((n) => expectNoSpoilers(world, n)));
  });

  it('keeps every item of an appeared character that is in a book up to n, in order', () => {
    for (const { characters } of worlds) {
      for (const n of BOOKS) {
        for (const character of characters) {
          const { visible } = filterCharacter(character, n);
          const expected = expectedVisible(character, n);
          expect(visible.epithets).toEqual(expected.epithets);
          expect(visible.role).toEqual(expected.role);
          expect(visible.moments).toEqual(expected.moments);
          expect(visible.quotes).toEqual(expected.quotes);
          expect(visible.fate).toEqual(expected.fate);
          expect(visible.image).toEqual(expected.image);
          expect(visible.id).toBe(character.id);
          expect(visible.firstBook).toBe(character.firstBook);
        }
      }
    }
  });

  it('reports exactly the removed items as hidden, with the book where each becomes visible', () => {
    for (const { characters } of worlds) {
      for (const n of BOOKS) {
        for (const character of characters) {
          const { hidden } = filterCharacter(character, n);
          expect(sortHidden(hidden)).toEqual(sortHidden(expectedHidden(character, n)));
          for (const entry of hidden) expect(entry.book).toBeGreaterThan(n);
        }
      }
    }
  });

  it('keeps exactly the relations whose book and both endpoints have appeared', () => {
    for (const { characters, relations } of worlds) {
      for (const n of BOOKS) {
        const firstBooks = new Map(characters.map((c) => [c.id, c.firstBook]));
        const expected = relations.filter(
          (r) => r.book <= n && (firstBooks.get(r.from) ?? Infinity) <= n && (firstBooks.get(r.to) ?? Infinity) <= n,
        );
        expect(filterRelations(relations, characters, n)).toEqual(expected);
      }
    }
  });

  it('returns every place in input order, keeping exactly the visible mentions and links', () => {
    for (const { characters, places } of worlds) {
      for (const n of BOOKS) {
        const firstBooks = new Map(characters.map((c) => [c.id, c.firstBook]));
        const filtered = filterPlaces(places, characters, n);
        expect(filtered).toHaveLength(places.length);
        filtered.forEach(({ place, dimmed }, i) => {
          const source = places[i] as Place;
          const mentions = source.mentions.filter((m) => m.book <= n);
          const links = source.characters.filter((l) => l.book <= n && (firstBooks.get(l.id) ?? Infinity) <= n);
          expect(place).toEqual({ ...source, mentions, characters: links });
          expect(dimmed).toBe(mentions.length === 0);
        });
      }
    }
  });
});

describe('spoiler filters: real dataset', () => {
  it('has no spoilers at any reading position', () => {
    expect(dataset.characters.length).toBeGreaterThan(0);
    for (const n of BOOKS) expectNoSpoilers(dataset, n);
  });
});

describe('spoiler filters: edge cases', () => {
  const build = (overrides: Partial<Character> = {}): Character => ({
    id: 'achilles',
    side: 'achaean',
    name: { en: 'Achilles', ru: 'Ахиллес', el: 'Αχιλλέας', grc: 'Ἀχιλλεύς' },
    firstBook: 1,
    epithets: [{ ...refFor(1), grc: 'ε', text }],
    role: [textItem(0)],
    moments: [textItem(1), textItem(9)],
    fate: textItem(22),
    quotes: [{ ...refFor(9), grc: 'q', en: 'q', ru: 'q', el: 'q' }],
    image: makeImage(0),
    ...overrides,
  });

  const relation = (overrides: Partial<Relation> = {}): Relation => ({
    ...refFor(0),
    id: 'r1',
    from: 'a',
    to: 'b',
    type: 'friend',
    ...overrides,
  });

  const withFirstBook = (id: string, firstBook: number): Character => build({ id, firstBook });

  it('treats book 0 as always visible and later books as visible from their own book', () => {
    expect(isVisible({ book: 0 }, 1)).toBe(true);
    expect(isVisible({ book: 5, ref: '5.1' }, 4)).toBe(false);
    expect(isVisible({ book: 5, ref: '5.1' }, 5)).toBe(true);
  });

  it('shows book-0 items at n = 1 for a character who has appeared', () => {
    const character = build({ firstBook: 1 });
    const { visible, hidden } = filterCharacter(character, 1);
    expect(visible.role).toEqual(character.role);
    expect(visible.image).toEqual(character.image);
    expect(hidden.map((h) => h.kind).sort()).toEqual(['fate', 'moment', 'quote']);
  });

  it('shows everything when the reader has finished the poem', () => {
    const character = build();
    const { visible, hidden } = filterCharacter(character, 24);
    expect(visible).toEqual(character);
    expect(hidden).toEqual([]);
  });

  it('hides every item of a character who has not appeared and reports their first book', () => {
    const character = build({ firstBook: 6 });
    const { visible, hidden } = filterCharacter(character, 5);
    expect(visible.epithets).toEqual([]);
    expect(visible.role).toEqual([]);
    expect(visible.moments).toEqual([]);
    expect(visible.quotes).toEqual([]);
    expect(visible.fate).toBeUndefined();
    expect(visible.image).toBeUndefined();
    expect(hidden).toHaveLength(1 + 1 + 2 + 1 + 1 + 1);
    expect(hidden.map((h) => h.kind)).toContain('role');
    expect(hidden.map((h) => h.kind)).toContain('image');
    expect(hidden.filter((h) => h.kind === 'moment').map((h) => h.book).sort()).toEqual([6, 9]);
    expect(hidden.find((h) => h.kind === 'epithet')?.book).toBe(6);
    expect(hidden.find((h) => h.kind === 'role')?.book).toBe(6);
    expect(hidden.find((h) => h.kind === 'image')?.book).toBe(6);
  });

  it('reports the later of the item book and the first book for a character who has not appeared', () => {
    const character = build({ firstBook: 6, fate: textItem(22), image: makeImage(0) });
    const { hidden } = filterCharacter(character, 5);
    expect(hidden.find((h) => h.kind === 'fate')?.book).toBe(22);
    expect(hidden.find((h) => h.kind === 'image')?.book).toBe(6);
  });

  it('reports that a character appears from their first book', () => {
    const character = build({ firstBook: 6 });
    expect(characterAppears(character, 5)).toBe(false);
    expect(characterAppears(character, 6)).toBe(true);
  });

  it('hides a book-16 killed relation at n = 15 and shows it at n = 16', () => {
    const characters = [withFirstBook('a', 1), withFirstBook('b', 1)];
    const killed = relation({ ...refFor(16), type: 'killed' });
    expect(filterRelations([killed], characters, 15)).toEqual([]);
    expect(filterRelations([killed], characters, 16)).toEqual([killed]);
  });

  it('hides a book-0 relation while either endpoint has not appeared', () => {
    const characters = [withFirstBook('a', 1), withFirstBook('b', 8)];
    expect(filterRelations([relation()], characters, 7)).toEqual([]);
    expect(filterRelations([relation({ from: 'b', to: 'a' })], characters, 7)).toEqual([]);
    expect(filterRelations([relation()], characters, 8)).toHaveLength(1);
  });

  it('hides a relation whose endpoint id is unknown', () => {
    const characters = [withFirstBook('a', 1), withFirstBook('b', 1)];
    expect(filterRelations([relation({ to: 'nobody' })], characters, 24)).toEqual([]);
    expect(filterRelations([relation({ from: 'nobody' })], characters, 24)).toEqual([]);
  });

  it('hides an image tagged book 17 at n = 5 and reports it as an image of book 17', () => {
    const character = build({ firstBook: 1, image: makeImage(17) });
    const { visible, hidden } = filterCharacter(character, 5);
    expect(visible.image).toBeUndefined();
    expect(hidden).toContainEqual({ kind: 'image', book: 17 });
  });

  it('dims a place whose only mention and link are still hidden', () => {
    const characters = [withFirstBook('a', 4)];
    const place: Place = {
      id: 'troy',
      name: { en: 'Troy', ru: 'Троя', el: 'Τροία', grc: 'Ἴλιος' },
      lat: 0,
      lon: 0,
      certainty: 'certain',
      kind: 'city',
      characters: [{ ...refFor(0), id: 'a' }],
      mentions: [textItem(3)],
    };
    const filtered = filterPlaces([place], characters, 2);
    expect(filtered).toHaveLength(1);
    expect(filtered[0]).toMatchObject({ place: { ...place, characters: [], mentions: [] }, dimmed: true });
    expect(filterPlaces([place], characters, 4)[0]?.dimmed).toBe(false);
  });

  it('dims a place with a visible character link but no visible mention', () => {
    const characters = [withFirstBook('a', 1)];
    const place: Place = {
      id: 'opous',
      name: { en: 'Opous', ru: 'Опунт', el: 'Οποῦς', grc: 'Ὀπόεις' },
      lat: 0,
      lon: 0,
      certainty: 'certain',
      kind: 'city',
      characters: [{ ...refFor(0), id: 'a' }],
      mentions: [textItem(18)],
    };
    const [entry] = filterPlaces([place], characters, 5);
    expect(entry?.place.characters).toEqual(place.characters);
    expect(entry?.place.mentions).toEqual([]);
    expect(entry?.dimmed).toBe(true);
    expect(filterPlaces([place], characters, 18)[0]?.dimmed).toBe(false);
  });

  it('reports the book of every hidden mention so the view can render reveal placeholders', () => {
    const characters = [withFirstBook('a', 1)];
    const place: Place = {
      id: 'troy',
      name: { en: 'Troy', ru: 'Троя', el: 'Τροία', grc: 'Ἴλιος' },
      lat: 0,
      lon: 0,
      certainty: 'certain',
      kind: 'city',
      characters: [],
      mentions: [textItem(1), textItem(22), textItem(9)],
    };
    const [entry] = filterPlaces([place], characters, 5);
    expect([...(entry?.hiddenMentionBooks ?? [])].sort((a, b) => a - b)).toEqual([9, 22]);
    expect(filterPlaces([place], characters, 24)[0]?.hiddenMentionBooks).toEqual([]);
  });

  it('does not dim a place whose mention is visible even when every character link is hidden', () => {
    const characters = [withFirstBook('a', 10)];
    const place: Place = {
      id: 'troy',
      name: { en: 'Troy', ru: 'Троя', el: 'Τροία', grc: 'Ἴλιος' },
      lat: 0,
      lon: 0,
      certainty: 'certain',
      kind: 'city',
      characters: [{ ...refFor(10), id: 'a' }],
      mentions: [textItem(1)],
    };
    const [entry] = filterPlaces([place], characters, 5);
    expect(entry?.place.characters).toEqual([]);
    expect(entry?.dimmed).toBe(false);
  });

  it('treats reading position 0 as having seen nothing but book-0 items of nobody', () => {
    const characters = [withFirstBook('a', 1), withFirstBook('b', 1)];
    expect(filterRelations([relation()], characters, 0)).toEqual([]);
    expect(characterAppears(characters[0] as Character, 0)).toBe(false);
    const { visible, hidden } = filterCharacter(characters[0] as Character, 0);
    expect(visible.role).toEqual([]);
    expect(visible.fate).toBeUndefined();
    expect(visible.image).toBeUndefined();
    expect(hidden.every((entry) => entry.book >= 1)).toBe(true);
  });

  it('does not mutate its inputs', () => {
    const { characters, relations, places } = makeWorld(7);
    const before = structuredClone({ characters, relations, places });
    for (const n of [1, 5, 12, 24]) {
      characters.forEach((c) => filterCharacter(c, n));
      filterRelations(relations, characters, n);
      filterPlaces(places, characters, n);
    }
    expect({ characters, relations, places }).toEqual(before);
  });
});
