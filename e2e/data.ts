import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BookEntry, Character, Lang, Meta, Place, Relation, RelationType, Source } from '../src/data/types.ts';

const dataDir = join(process.cwd(), 'data');

function readJson<T>(...segments: string[]): T {
  return JSON.parse(readFileSync(join(dataDir, ...segments), 'utf8')) as T;
}

export const books: BookEntry[] = readJson('books.json');
export const characters: Character[] = readdirSync(join(dataDir, 'characters'))
  .filter((file) => file.endsWith('.json'))
  .sort()
  .map((file) => readJson<Character>('characters', file));
export const relations: Relation[] = readJson('relations.json');
export const places: Place[] = readJson('places.json');
export const sources: Source[] = readJson('sources.json');
export const meta: Meta = readJson('meta.json');

export const EXPECTED_CHARACTER_COUNT = 32;
export const MIN_PLACES = 35;
export const MAX_PLACES = 45;
export const FINISHED = 24;

export function character(id: string): Character {
  const found = characters.find((c) => c.id === id);
  if (!found) throw new Error(`data/characters/${id}.json is missing`);
  return found;
}

export function visibleRelations(book: number, type?: RelationType): Relation[] {
  const firstBook = (id: string) => characters.find((c) => c.id === id)?.firstBook ?? 0;
  return relations.filter(
    (rel) =>
      (type === undefined || rel.type === type) &&
      Math.max(rel.book, firstBook(rel.from), firstBook(rel.to)) <= book,
  );
}

export function visibleCharacters(book: number): Character[] {
  return characters.filter((c) => c.firstBook <= book);
}

export function relationTypes(): RelationType[] {
  return [...new Set(relations.map((rel) => rel.type))];
}

export function textLength(c: Character): number {
  return JSON.stringify(c).length;
}

export function hiddenTexts(c: Character, book: number, lang: Lang): string[] {
  const texts: string[] = [];
  for (const e of c.epithets) if (e.book > book) texts.push(e.grc, e.text[lang]);
  for (const item of [...c.role, ...c.moments, c.fate]) if (item.book > book) texts.push(item.text[lang]);
  for (const q of c.quotes) if (q.book > book) texts.push(q.grc, q[lang]);
  return texts;
}

export function visibleLinks(place: Place, book: number): Place['characters'] {
  const firstBook = (id: string) => character(id).firstBook;
  return place.characters.filter((link) => Math.max(link.book, firstBook(link.id)) <= book);
}

export function visibleMentions(place: Place, book: number): Place['mentions'] {
  return place.mentions.filter((mention) => mention.book <= book);
}
