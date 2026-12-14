import { LANGS } from '../lang.ts';
import type { Lang } from '../lang.ts';
import { MAX_BOOK, SIDE_COUNTS } from './types.ts';

export type ValidationMode = 'full' | 'partial';

export type IssueCode =
  | 'schema'
  | 'duplicate-id'
  | 'l10n'
  | 'script'
  | 'grc'
  | 'book-range'
  | 'book-ref'
  | 'ref-on-background'
  | 'nfc'
  | 'coordinates'
  | 'count'
  | 'dangling-relation'
  | 'dangling-place-link'
  | 'dangling-book-link'
  | 'dangling-catalogue-link'
  | 'catalogue-order'
  | 'missing-source'
  | 'source-kind'
  | 'id-format'
  | 'url'
  | 'i18n'
  | 'name-leak';

export interface AssetRequirement {
  kind: AssetKind;
  /** When set, the credit must reference exactly this source; otherwise any asset of the kind will do. */
  sourceId?: string;
}

export interface ValidationOptions {
  requiredAssets?: AssetRequirement[];
  /** Contents of `data/name-forms.json`; when given, the name rule is enforced. */
  nameForms?: unknown;
}

export interface Issue {
  code: IssueCode;
  /** JSON-path-like location, e.g. `characters[achilles].quotes[0].ref`. */
  path: string;
  message: string;
}

type Obj = Record<string, unknown>;

const SIDES = Object.keys(SIDE_COUNTS);
const RELATION_TYPES = ['parent', 'spouse', 'sibling', 'friend', 'enemy', 'patron', 'killed'];
const CERTAINTIES = ['certain', 'probable', 'disputed'];
const SOURCE_KINDS = ['text', 'data', 'image', 'tiles', 'font', 'geo', 'library'];
const ASSET_KINDS = ['font', 'tiles', 'geo', 'library'] as const;
type AssetKind = (typeof ASSET_KINDS)[number];
const COLLECTIONS = ['characters', 'relations', 'places', 'sources'] as const;
const REF_PATTERN = /^(\d{1,2})\.\d{1,4}(-\d{1,4})?$/;
const CYRILLIC = /\p{Script=Cyrillic}/u;
const GREEK = /\p{Script=Greek}/u;
const ID_PATTERN = /^[a-z0-9-]+$/;
const PLACEHOLDER = /\{(\w+)\}/g;
const BOOK_CHARACTER_COUNT = [0, 8] as const;
const BOOK_PLACE_COUNT = [0, 4] as const;
const PLACE_COUNT = [35, 45] as const;
const EPITHET_COUNT = [1, 3] as const;
const MOMENT_COUNT = [4, 8] as const;
const QUOTE_COUNT = [1, 2] as const;
const MIN_ROLE_PARAGRAPHS = 2;
const LAT_RANGE = [30, 46] as const;
const LON_RANGE = [12, 45] as const;
const CATALOGUE_LAT_RANGE = [34, 42] as const;
const CATALOGUE_LON_RANGE = [19, 29] as const;
const CATALOGUE_BOOK = 2;
const CATALOGUE_LINES = [494, 759] as const;
const CATALOGUE_REF = `${CATALOGUE_BOOK}.${CATALOGUE_LINES[0]}-${CATALOGUE_LINES[1]}`;
const CATALOGUE_CONTINGENTS = 29;
const CATALOGUE_SHIPS = 1186;

/** Flipped to true once the full 29-entry data/catalogue.json replaces the stub. */
export const CATALOGUE_COMPLETE = true;

const isObj = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isBlank = (value: unknown): boolean => typeof value !== 'string' || value.trim() === '';

class Checker {
  readonly issues: Issue[] = [];

  add(code: IssueCode, path: string, message: string): void {
    this.issues.push({ code, path, message });
  }

  string(item: Obj, key: string, path: string): string | undefined {
    const value = item[key];
    if (isBlank(value)) {
      this.add('schema', `${path}.${key}`, 'expected a non-empty string');
      return undefined;
    }
    return value as string;
  }

  id(item: Obj, path: string): void {
    const id = this.string(item, 'id', path);
    if (id !== undefined && !ID_PATTERN.test(id)) {
      this.add('id-format', `${path}.id`, 'id must match ^[a-z0-9-]+$');
    }
  }

  url(item: Obj, key: string, path: string, options: { allowHttp?: boolean } = {}): void {
    const value = item[key];
    if (isBlank(value)) return;
    const pattern = options.allowHttp ? /^https?:\/\/[^\s/]+/ : /^https:\/\/[^\s/]+/;
    if (!pattern.test(value as string)) {
      this.add('url', `${path}.${key}`, options.allowHttp ? 'expected an http(s) URL' : 'expected an https:// URL');
    }
  }

  oneOf(item: Obj, key: string, allowed: readonly string[], path: string): void {
    if (!allowed.includes(item[key] as string)) {
      this.add('schema', `${path}.${key}`, `expected one of ${allowed.join(', ')}`);
    }
  }

  array(item: Obj, key: string, path: string): unknown[] {
    const value = item[key];
    if (!Array.isArray(value)) {
      this.add('schema', `${path}.${key}`, 'expected an array');
      return [];
    }
    return value;
  }

  object(item: Obj, key: string, path: string): Obj | undefined {
    const value = item[key];
    if (!isObj(value)) {
      this.add('schema', `${path}.${key}`, 'expected an object');
      return undefined;
    }
    return value;
  }

  localized(value: unknown, path: string): void {
    if (!isObj(value)) {
      this.add('l10n', path, 'expected an { en, ru, el } object');
      return;
    }
    for (const lang of LANGS) {
      if (isBlank(value[lang])) this.add('l10n', `${path}.${lang}`, `missing ${lang} text`);
    }
    this.scripts(value, path);
  }

  localizedName(value: unknown, path: string): boolean {
    this.localized(value, path);
    if (isObj(value)) this.greek(value.grc, `${path}.grc`);
    return isObj(value);
  }

  scripts(value: Obj, path: string): void {
    if (!isBlank(value.ru) && !CYRILLIC.test(value.ru as string)) {
      this.add('script', `${path}.ru`, 'Russian text contains no Cyrillic letters');
    }
    if (!isBlank(value.el) && !GREEK.test(value.el as string)) {
      this.add('script', `${path}.el`, 'Modern Greek text contains no Greek letters');
    }
  }

  greek(value: unknown, path: string): void {
    if (isBlank(value) || !GREEK.test(value as string)) {
      this.add('grc', path, 'expected Ancient Greek text');
    }
  }

  tagged(item: Obj, path: string, options: { requirePoem?: boolean } = {}): void {
    const { book, ref } = item;
    if (typeof book !== 'number') {
      this.add('schema', `${path}.book`, 'book must be a number');
      return;
    }
    if (!Number.isInteger(book) || book < 0 || book > MAX_BOOK) {
      this.add('book-range', `${path}.book`, `book must be an integer 0–${MAX_BOOK}`);
      return;
    }
    if (options.requirePoem && book === 0) {
      this.add('book-range', `${path}.book`, 'must come from the poem (book 1–24)');
    }
    if (book === 0) {
      if (ref !== undefined) this.add('ref-on-background', `${path}.ref`, 'background items (book 0) take no ref');
      return;
    }
    if (ref === undefined) {
      this.add('book-ref', `${path}.ref`, `book ${book} needs a ref`);
      return;
    }
    const match = typeof ref === 'string' ? REF_PATTERN.exec(ref) : null;
    if (!match) {
      this.add('book-ref', `${path}.ref`, 'ref must look like "16.818" or "16.818-822"');
    } else if (Number(match[1]) !== book) {
      this.add('book-ref', `${path}.ref`, `ref ${ref} does not belong to book ${book}`);
    }
  }

  textItem(value: unknown, path: string): void {
    if (!isObj(value)) {
      this.add('schema', path, 'expected an object');
      return;
    }
    this.tagged(value, path);
    this.localized(value.text, `${path}.text`);
  }

  name(item: Obj, path: string): void {
    const name = item.name;
    this.localized(name, `${path}.name`);
    if (isObj(name)) this.greek(name.grc, `${path}.name.grc`);
  }

  nfc(value: unknown, path: string): void {
    if (typeof value === 'string') {
      if (value !== value.normalize('NFC')) this.add('nfc', path, 'text is not NFC-normalized');
    } else if (Array.isArray(value)) {
      value.forEach((entry, index) => this.nfc(entry, `${path}[${index}]`));
    } else if (isObj(value)) {
      for (const [key, entry] of Object.entries(value)) this.nfc(entry, `${path}.${key}`);
    }
  }
}

function label(item: unknown, index: number): string {
  return isObj(item) && typeof item.id === 'string' && item.id !== '' ? item.id : String(index);
}

function checkCharacter(c: Checker, item: Obj, path: string): void {
  c.id(item, path);
  c.oneOf(item, 'side', SIDES, path);
  c.name(item, path);

  const firstBook = item.firstBook;
  if (typeof firstBook !== 'number') {
    c.add('schema', `${path}.firstBook`, 'firstBook must be a number');
  } else if (!Number.isInteger(firstBook) || firstBook < 1 || firstBook > MAX_BOOK) {
    c.add('book-range', `${path}.firstBook`, `firstBook must be an integer 1–${MAX_BOOK}`);
  }

  c.array(item, 'epithets', path).forEach((epithet, i) => {
    const p = `${path}.epithets[${i}]`;
    if (!isObj(epithet)) return c.add('schema', p, 'expected an object');
    c.tagged(epithet, p);
    c.greek(epithet.grc, `${p}.grc`);
    c.localized(epithet.text, `${p}.text`);
  });
  c.array(item, 'role', path).forEach((entry, i) => c.textItem(entry, `${path}.role[${i}]`));
  c.array(item, 'moments', path).forEach((entry, i) => c.textItem(entry, `${path}.moments[${i}]`));
  if (c.object(item, 'fate', path)) c.textItem(item.fate, `${path}.fate`);

  c.array(item, 'quotes', path).forEach((quote, i) => {
    const p = `${path}.quotes[${i}]`;
    if (!isObj(quote)) return c.add('schema', p, 'expected an object');
    c.tagged(quote, p, { requirePoem: true });
    c.greek(quote.grc, `${p}.grc`);
    for (const lang of LANGS) {
      if (isBlank(quote[lang])) c.add('l10n', `${p}.${lang}`, `missing ${lang} translation`);
    }
    c.scripts(quote, p);
  });

  const image = c.object(item, 'image', path);
  if (image) {
    const p = `${path}.image`;
    c.tagged(image, p);
    for (const key of ['file', 'sourceId', 'credit', 'license', 'sourceUrl']) c.string(image, key, p);
    c.url(image, 'sourceUrl', p);
    c.localized(image.title, `${p}.title`);
  }
}

function checkRelation(c: Checker, item: Obj, path: string): void {
  c.id(item, path);
  c.string(item, 'from', path);
  c.string(item, 'to', path);
  c.oneOf(item, 'type', RELATION_TYPES, path);
  c.tagged(item, path);
  if (item.note !== undefined) c.localized(item.note, `${path}.note`);
}

function checkBook(c: Checker, item: Obj, path: string): void {
  const { book } = item;
  if (typeof book !== 'number') c.add('schema', `${path}.book`, 'book must be a number');
  else if (!Number.isInteger(book) || book < 1 || book > MAX_BOOK) c.add('book-range', `${path}.book`, `book must be an integer 1–${MAX_BOOK}`);
  c.localized(item.title, `${path}.title`);
  if (isObj(item.title)) c.greek(item.title.grc, `${path}.title.grc`);
  c.localized(item.summary, `${path}.summary`);
  for (const [key, range] of [['characters', BOOK_CHARACTER_COUNT], ['places', BOOK_PLACE_COUNT]] as const) {
    const ids = c.array(item, key, path);
    checkCardinality(c, ids, `${path}.${key}`, range);
    ids.forEach((id, i) => {
      if (isBlank(id)) c.add('schema', `${path}.${key}[${i}]`, 'expected a non-empty id');
      else if (ids.indexOf(id) !== i) c.add('duplicate-id', `${path}.${key}[${i}]`, `duplicate id "${String(id)}"`);
    });
  }
}

function checkPlace(c: Checker, item: Obj, path: string): void {
  c.id(item, path);
  c.name(item, path);
  c.oneOf(item, 'certainty', CERTAINTIES, path);
  c.string(item, 'kind', path);

  for (const [key, [min, max]] of [['lat', LAT_RANGE], ['lon', LON_RANGE]] as const) {
    const value = item[key];
    if (typeof value !== 'number') {
      c.add('schema', `${path}.${key}`, `${key} must be a number`);
    } else if (!Number.isFinite(value) || value < min || value > max) {
      c.add('coordinates', `${path}.${key}`, `${key} must be within ${min}–${max}`);
    }
  }

  c.array(item, 'characters', path).forEach((link, i) => {
    const p = `${path}.characters[${i}]`;
    if (!isObj(link)) return c.add('schema', p, 'expected an object');
    c.string(link, 'id', p);
    c.tagged(link, p);
  });
  c.array(item, 'mentions', path).forEach((entry, i) => c.textItem(entry, `${path}.mentions[${i}]`));
  if (item.pleiades !== undefined && isBlank(item.pleiades)) {
    c.add('schema', `${path}.pleiades`, 'expected a non-empty string');
  }
  c.url(item, 'pleiades', path);
}

function lineRange(ref: unknown): [number, number] | undefined {
  const match = typeof ref === 'string' ? /^(\d{1,2})\.(\d{1,4})(?:-(\d{1,4}))?$/.exec(ref) : null;
  if (!match || Number(match[1]) !== CATALOGUE_BOOK) return undefined;
  const start = Number(match[2]);
  return [start, match[3] ? Number(match[3]) : start];
}

function checkContingent(c: Checker, item: Obj, path: string, index: number): void {
  c.id(item, path);
  if (item.order !== index + 1) c.add('catalogue-order', `${path}.order`, `expected order ${index + 1}, in Homer's sequence without gaps`);
  if (!Number.isInteger(item.ships) || (item.ships as number) < 1) c.add('schema', `${path}.ships`, 'ships must be a positive integer');
  if (c.localizedName(item.people, `${path}.people`)) c.nfc(item.people, `${path}.people`);

  const range = lineRange(item.ref);
  if (range === undefined) {
    c.add('book-ref', `${path}.ref`, `ref must look like "${CATALOGUE_BOOK}.494-510"`);
  } else if (range[0] > range[1] || range[0] < CATALOGUE_LINES[0] || range[1] > CATALOGUE_LINES[1]) {
    c.add('book-ref', `${path}.ref`, `ref must lie within ${CATALOGUE_REF}`);
  }

  const leaders = c.array(item, 'leaders', path);
  if (leaders.length === 0) c.add('count', `${path}.leaders`, 'expected at least one leader');
  leaders.forEach((leader, i) => {
    const p = `${path}.leaders[${i}]`;
    if (!isObj(leader)) return c.add('schema', p, 'expected an object');
    c.localizedName(leader.name, `${p}.name`);
    if (leader.characterId !== undefined && isBlank(leader.characterId)) c.add('schema', `${p}.characterId`, 'expected a non-empty string');
  });

  const home = c.object(item, 'home', path);
  if (!home) return;
  const p = `${path}.home`;
  c.localizedName(home.name, `${p}.name`);
  for (const [key, [min, max]] of [['lat', CATALOGUE_LAT_RANGE], ['lon', CATALOGUE_LON_RANGE]] as const) {
    const value = home[key];
    if (typeof value !== 'number') c.add('schema', `${p}.${key}`, `${key} must be a number`);
    else if (!Number.isFinite(value) || value < min || value > max) c.add('coordinates', `${p}.${key}`, `${key} must be within ${min}–${max}`);
  }
  for (const key of ['placeId', 'pleiades']) {
    if (home[key] !== undefined && isBlank(home[key])) c.add('schema', `${p}.${key}`, 'expected a non-empty string');
  }
  c.url(home, 'pleiades', p);
}

function checkCatalogue(c: Checker, value: unknown, mode: ValidationMode): Obj | undefined {
  if (value === undefined) {
    if (mode === 'full') c.add('schema', 'catalogue', 'catalogue is required');
    return undefined;
  }
  if (!isObj(value)) {
    c.add('schema', 'catalogue', 'expected an object');
    return undefined;
  }
  if (value.book !== CATALOGUE_BOOK) c.add('schema', 'catalogue.book', `expected ${CATALOGUE_BOOK}`);
  if (value.ref !== CATALOGUE_REF) c.add('schema', 'catalogue.ref', `expected "${CATALOGUE_REF}"`);

  const contingents = c.array(value, 'contingents', 'catalogue');
  const seen = new Set<string>();
  let previousEnd = CATALOGUE_LINES[0] - 1;
  let ships = 0;
  contingents.forEach((item, index) => {
    const path = `catalogue.contingents[${label(item, index)}]`;
    if (!isObj(item)) return c.add('schema', path, 'expected an object');
    if (typeof item.id === 'string') {
      if (seen.has(item.id)) c.add('duplicate-id', path, `duplicate id "${item.id}"`);
      seen.add(item.id);
    }
    checkContingent(c, item, path, index);
    c.nfc(item, path);
    const range = lineRange(item.ref);
    if (range !== undefined) {
      if (range[0] <= previousEnd) c.add('catalogue-order', `${path}.ref`, `lines overlap or are out of order (previous contingent ends at ${previousEnd})`);
      previousEnd = Math.max(previousEnd, range[1]);
    }
    if (typeof item.ships === 'number') ships += item.ships;
  });

  if (CATALOGUE_COMPLETE) {
    if (contingents.length !== CATALOGUE_CONTINGENTS) {
      c.add('count', 'catalogue.contingents', `expected ${CATALOGUE_CONTINGENTS} contingents, found ${contingents.length}`);
    }
    if (ships !== CATALOGUE_SHIPS) c.add('count', 'catalogue.contingents', `expected ${CATALOGUE_SHIPS} ships in total, found ${ships}`);
  }
  return value;
}

function checkSource(c: Checker, item: Obj, path: string): void {
  c.id(item, path);
  for (const key of ['title', 'author', 'license', 'url']) c.string(item, key, path);
  c.oneOf(item, 'kind', SOURCE_KINDS, path);
  c.url(item, 'url', path, { allowHttp: item.kind === 'tiles' });
}

function checkMeta(c: Checker, meta: unknown): Obj[] {
  if (!isObj(meta)) {
    c.add('schema', 'meta', 'expected an object');
    return [];
  }
  const reviewed = c.object(meta, 'reviewed', 'meta');
  if (reviewed) {
    for (const lang of LANGS) {
      if (typeof reviewed[lang] !== 'boolean') c.add('schema', `meta.reviewed.${lang}`, 'expected a boolean');
    }
  }
  const assets: Obj[] = [];
  c.array(meta, 'assets', 'meta').forEach((asset, i) => {
    const p = `meta.assets[${i}]`;
    if (!isObj(asset)) return c.add('schema', p, 'expected an object');
    c.oneOf(asset, 'kind', ASSET_KINDS, p);
    c.string(asset, 'name', p);
    c.string(asset, 'sourceId', p);
    assets.push(asset);
  });
  return assets;
}

const CHECKERS = {
  characters: checkCharacter,
  relations: checkRelation,
  places: checkPlace,
  sources: checkSource,
} as const;

export function validateDataset(data: unknown, mode: ValidationMode, options: ValidationOptions = {}): Issue[] {
  const c = new Checker();
  if (!isObj(data)) {
    c.add('schema', '$', 'dataset must be an object');
    return c.issues;
  }

  const items: Record<(typeof COLLECTIONS)[number], Obj[]> = { characters: [], relations: [], places: [], sources: [] };

  for (const key of COLLECTIONS) {
    const value = data[key];
    if (value === undefined) {
      if (mode === 'full') c.add('schema', key, `${key} is required`);
      continue;
    }
    if (!Array.isArray(value)) {
      c.add('schema', key, 'expected an array');
      continue;
    }
    const seen = new Set<string>();
    value.forEach((item, index) => {
      const path = `${key}[${label(item, index)}]`;
      if (!isObj(item)) return c.add('schema', path, 'expected an object');
      if (typeof item.id === 'string') {
        if (seen.has(item.id)) c.add('duplicate-id', path, `duplicate id "${item.id}"`);
        seen.add(item.id);
      }
      CHECKERS[key](c, item, path);
      c.nfc(item, path);
      items[key].push(item);
    });
  }

  const books = checkBooks(c, data.books, mode);
  const catalogue = checkCatalogue(c, data.catalogue, mode);

  let assets: Obj[] = [];
  if (data.meta === undefined) {
    if (mode === 'full') c.add('schema', 'meta', 'meta is required');
  } else {
    assets = checkMeta(c, data.meta);
    c.nfc(data.meta, 'meta');
  }

  if (mode === 'full') {
    checkCrossReferences(c, items, assets, options.requiredAssets ?? []);
    checkBookReferences(c, books, items.characters, items.places);
    if (catalogue) checkCatalogueReferences(c, catalogue, items.characters, items.places);
  }
  if (options.nameForms !== undefined) checkNameRule(c, items, books, options.nameForms, catalogue);
  return c.issues;
}

function checkBooks(c: Checker, value: unknown, mode: ValidationMode): Obj[] {
  if (value === undefined) {
    if (mode === 'full') c.add('schema', 'books', 'books is required');
    return [];
  }
  if (!Array.isArray(value)) {
    c.add('schema', 'books', 'expected an array');
    return [];
  }
  const entries: Obj[] = [];
  value.forEach((item, index) => {
    const path = `books[${isObj(item) && typeof item.book === 'number' ? item.book : index}]`;
    if (!isObj(item)) return c.add('schema', path, 'expected an object');
    checkBook(c, item, path);
    c.nfc(item, path);
    entries.push(item);
  });
  if (mode === 'full') {
    if (value.length !== MAX_BOOK) c.add('count', 'books', `expected ${MAX_BOOK} entries, found ${value.length}`);
    for (let n = 1; n <= MAX_BOOK; n++) {
      const found = entries.filter((entry) => entry.book === n).length;
      if (found !== 1) c.add('count', `books[${n}]`, `expected exactly one entry for book ${n}, found ${found}`);
    }
  }
  return entries;
}

function checkBookReferences(c: Checker, books: Obj[], characters: Obj[], places: Obj[]): void {
  const firstBooks = new Map(characters.map((ch) => [ch.id, ch.firstBook]));
  const placeIds = new Set(places.map((place) => place.id));
  books.forEach((entry) => {
    const path = `books[${String(entry.book)}]`;
    const ids = (key: string): unknown[] => (Array.isArray(entry[key]) ? entry[key] : []);
    ids('characters').forEach((id, i) => {
      const first = firstBooks.get(id);
      if (first === undefined) c.add('dangling-book-link', `${path}.characters[${i}]`, `unknown character "${String(id)}"`);
      else if (typeof entry.book === 'number' && typeof first === 'number' && first > entry.book) {
        c.add('book-range', `${path}.characters[${i}]`, `"${String(id)}" first appears in book ${first}, after book ${entry.book}`);
      }
    });
    ids('places').forEach((id, i) => {
      if (!placeIds.has(id)) c.add('dangling-book-link', `${path}.places[${i}]`, `unknown place "${String(id)}"`);
    });
  });
}

function checkCatalogueReferences(c: Checker, catalogue: Obj, characters: Obj[], places: Obj[]): void {
  const firstBooks = new Map(characters.map((ch) => [ch.id, ch.firstBook]));
  const placeIds = new Set(places.map((place) => place.id));
  (Array.isArray(catalogue.contingents) ? catalogue.contingents : []).forEach((item, index) => {
    if (!isObj(item)) return;
    const path = `catalogue.contingents[${label(item, index)}]`;
    (Array.isArray(item.leaders) ? item.leaders : []).forEach((leader, i) => {
      if (!isObj(leader) || leader.characterId === undefined) return;
      const first = firstBooks.get(leader.characterId);
      if (first === undefined) {
        c.add('dangling-catalogue-link', `${path}.leaders[${i}].characterId`, `unknown character "${String(leader.characterId)}"`);
      } else if (typeof first === 'number' && first > CATALOGUE_BOOK) {
        c.add('book-range', `${path}.leaders[${i}].characterId`, `"${String(leader.characterId)}" first appears in book ${first}, after book ${CATALOGUE_BOOK}`);
      }
    });
    if (isObj(item.home) && item.home.placeId !== undefined && !placeIds.has(item.home.placeId)) {
      c.add('dangling-catalogue-link', `${path}.home.placeId`, `unknown place "${String(item.home.placeId)}"`);
    }
  });
}

interface NameRule {
  id: string;
  firstBook: number;
  patterns: Record<Lang, RegExp>;
}

function compileNameRules(c: Checker, characters: Obj[], forms: unknown): NameRule[] {
  if (!isObj(forms)) {
    c.add('schema', 'name-forms', 'expected an object keyed by character id');
    return [];
  }
  const rules: NameRule[] = [];
  characters.forEach((character, index) => {
    const { id, firstBook } = character;
    if (typeof id !== 'string' || typeof firstBook !== 'number') return;
    const path = `name-forms[${id}]`;
    const entry = forms[id];
    if (!isObj(entry)) {
      c.add('name-leak', path, `no name forms for character ${label(character, index)}`);
      return;
    }
    const patterns: Partial<Record<Lang, RegExp>> = {};
    for (const lang of LANGS) {
      const source = entry[lang];
      if (isBlank(source)) {
        c.add('name-leak', `${path}.${lang}`, 'expected a regular expression');
        continue;
      }
      try {
        patterns[lang] = new RegExp(source as string, 'u');
      } catch (error) {
        c.add('name-leak', `${path}.${lang}`, `pattern does not compile: ${(error as Error).message}`);
      }
    }
    if (LANGS.every((lang) => patterns[lang])) rules.push({ id, firstBook, patterns: patterns as Record<Lang, RegExp> });
  });
  for (const id of Object.keys(forms)) {
    if (!characters.some((character) => character.id === id)) {
      c.add('name-leak', `name-forms[${id}]`, 'no such character');
    }
  }
  return rules;
}

function checkNameRule(
  c: Checker,
  items: Record<(typeof COLLECTIONS)[number], Obj[]>,
  books: Obj[],
  forms: unknown,
  catalogue?: Obj,
): void {
  const rules = compileNameRules(c, items.characters, forms);
  const firstBooks = new Map(rules.map((rule) => [rule.id, rule.firstBook]));
  const bookOf = (item: unknown): number => (isObj(item) && typeof item.book === 'number' ? item.book : 0);

  const scan = (text: unknown, path: string, limit: number): void => {
    if (!isObj(text)) return;
    for (const lang of LANGS) {
      const value = text[lang];
      if (typeof value !== 'string') continue;
      for (const rule of rules) {
        if (rule.firstBook <= limit) continue;
        const match = rule.patterns[lang].exec(value);
        if (!match) continue;
        const start = Math.max(0, match.index - 30);
        const snippet = value.slice(start, match.index + match[0].length + 30);
        c.add(
          'name-leak',
          `${path}.${lang}`,
          `names ${rule.id} (first in book ${rule.firstBook}) in text limited to book ${limit}: "…${snippet}…"`,
        );
      }
    }
  };

  items.characters.forEach((character, index) => {
    const own = typeof character.firstBook === 'number' ? character.firstBook : 0;
    const path = `characters[${label(character, index)}]`;
    const scanItem = (item: unknown, itemPath: string, text: unknown): void =>
      scan(text, itemPath, Math.max(bookOf(item), own));
    const each = (key: string, textKey: string): void => {
      const list = character[key];
      if (!Array.isArray(list)) return;
      list.forEach((item, i) => scanItem(item, `${path}.${key}[${i}].${textKey}`, isObj(item) ? item[textKey] : undefined));
    };
    each('epithets', 'text');
    each('role', 'text');
    each('moments', 'text');
    scanItem(character.fate, `${path}.fate.text`, isObj(character.fate) ? character.fate.text : undefined);
    scanItem(character.image, `${path}.image.title`, isObj(character.image) ? character.image.title : undefined);
  });

  items.relations.forEach((relation, index) => {
    const limit = Math.max(
      bookOf(relation),
      firstBooks.get(String(relation.from)) ?? 0,
      firstBooks.get(String(relation.to)) ?? 0,
    );
    scan(relation.note, `relations[${label(relation, index)}].note`, limit);
  });

  books.forEach((entry) => {
    const limit = bookOf(entry);
    const path = `books[${limit}]`;
    scan(entry.title, `${path}.title`, limit);
    scan(entry.summary, `${path}.summary`, limit);
  });

  (Array.isArray(catalogue?.contingents) ? catalogue.contingents : []).forEach((item: unknown, index: number) => {
    if (!isObj(item)) return;
    const path = `catalogue.contingents[${label(item, index)}]`;
    scan(item.people, `${path}.people`, CATALOGUE_BOOK);
    if (isObj(item.home)) scan(item.home.name, `${path}.home.name`, CATALOGUE_BOOK);
    (Array.isArray(item.leaders) ? item.leaders : []).forEach((leader: unknown, i: number) => {
      if (isObj(leader)) scan(leader.name, `${path}.leaders[${i}].name`, CATALOGUE_BOOK);
    });
  });

  items.places.forEach((place, index) => {
    if (!Array.isArray(place.mentions)) return;
    place.mentions.forEach((mention, i) =>
      scan(isObj(mention) ? mention.text : undefined, `places[${label(place, index)}].mentions[${i}].text`, bookOf(mention)),
    );
  });
}

function checkCardinality(c: Checker, item: unknown, path: string, [min, max]: readonly [number, number]): void {
  if (!Array.isArray(item)) return;
  if (item.length < min || item.length > max) {
    c.add('count', path, `expected ${min}–${max} entries, found ${item.length}`);
  }
}

function checkProfileCardinalities(c: Checker, character: Obj, path: string): void {
  checkCardinality(c, character.epithets, `${path}.epithets`, EPITHET_COUNT);
  checkCardinality(c, character.moments, `${path}.moments`, MOMENT_COUNT);
  checkCardinality(c, character.quotes, `${path}.quotes`, QUOTE_COUNT);
  const role = character.role;
  if (!Array.isArray(role)) return;
  if (role.length < MIN_ROLE_PARAGRAPHS) {
    c.add('count', `${path}.role`, `expected at least ${MIN_ROLE_PARAGRAPHS} paragraphs, found ${role.length}`);
  } else if (!isObj(role[0]) || role[0].book !== 0) {
    c.add('book-range', `${path}.role[0].book`, 'the first role paragraph must be background (book 0)');
  }
}

function checkCrossReferences(
  c: Checker,
  items: Record<(typeof COLLECTIONS)[number], Obj[]>,
  assets: Obj[],
  requiredAssets: AssetRequirement[],
): void {
  const { characters, relations, places, sources } = items;

  const expectedCharacters = Object.values(SIDE_COUNTS).reduce((sum, count) => sum + count, 0);
  if (characters.length !== expectedCharacters) {
    c.add('count', 'characters', `expected ${expectedCharacters} characters, found ${characters.length}`);
  }
  for (const [side, expected] of Object.entries(SIDE_COUNTS)) {
    const actual = characters.filter((ch) => ch.side === side).length;
    if (actual !== expected) c.add('count', `characters(side=${side})`, `expected ${expected} ${side} characters, found ${actual}`);
  }

  characters.forEach((character, index) => checkProfileCardinalities(c, character, `characters[${label(character, index)}]`));
  if (places.length < PLACE_COUNT[0] || places.length > PLACE_COUNT[1]) {
    c.add('count', 'places', `expected ${PLACE_COUNT[0]}–${PLACE_COUNT[1]} places, found ${places.length}`);
  }

  const characterIds = new Set(characters.map((ch) => ch.id));
  relations.forEach((relation, index) => {
    const path = `relations[${label(relation, index)}]`;
    for (const end of ['from', 'to'] as const) {
      if (!characterIds.has(relation[end])) c.add('dangling-relation', `${path}.${end}`, `unknown character "${String(relation[end])}"`);
    }
    if (relation.from === relation.to) c.add('dangling-relation', path, 'a relation cannot point to itself');
  });

  places.forEach((place, index) => {
    const path = `places[${label(place, index)}]`;
    (Array.isArray(place.characters) ? place.characters : []).forEach((link, i) => {
      if (isObj(link) && !characterIds.has(link.id)) {
        c.add('dangling-place-link', `${path}.characters[${i}].id`, `unknown character "${String(link.id)}"`);
      }
    });
  });

  const sourceKinds = new Map(sources.map((s) => [s.id, s.kind]));
  characters.forEach((character, index) => {
    const image = character.image;
    if (!isObj(image)) return;
    const path = `characters[${label(character, index)}].image.sourceId`;
    if (!sourceKinds.has(image.sourceId)) {
      c.add('missing-source', path, `unknown source "${String(image.sourceId)}"`);
    } else if (sourceKinds.get(image.sourceId) !== 'image') {
      c.add('source-kind', path, `source "${String(image.sourceId)}" is a ${String(sourceKinds.get(image.sourceId))} source, expected image`);
    }
  });
  assets.forEach((asset, i) => {
    const path = `meta.assets[${i}].sourceId`;
    if (!sourceKinds.has(asset.sourceId)) {
      c.add('missing-source', path, `unknown source "${String(asset.sourceId)}"`);
    } else if (sourceKinds.get(asset.sourceId) !== asset.kind) {
      c.add('source-kind', path, `source "${String(asset.sourceId)}" is a ${String(sourceKinds.get(asset.sourceId))} source, expected ${String(asset.kind)}`);
    }
  });
  for (const kind of ASSET_KINDS) {
    if (!assets.some((asset) => asset.kind === kind)) c.add('missing-source', 'meta.assets', `no ${kind} asset credited`);
  }
  for (const { kind, sourceId } of requiredAssets) {
    if (sourceId !== undefined && !assets.some((asset) => asset.kind === kind && asset.sourceId === sourceId)) {
      c.add('missing-source', 'meta.assets', `no ${kind} asset credits "${sourceId}"`);
    }
  }
}

export function validateDictionaries(dictionaries: Record<string, unknown>): Issue[] {
  const issues: Issue[] = [];
  const add = (path: string, message: string): void => {
    issues.push({ code: 'i18n', path, message });
  };
  const placeholders = (text: string): string => [...new Set([...text.matchAll(PLACEHOLDER)].map((m) => m[1]))].sort().join(', ');

  const tables = new Map<string, Obj>();
  for (const lang of LANGS) {
    const table = dictionaries[lang];
    if (isObj(table)) tables.set(lang, table);
    else add(`i18n.${lang}`, 'expected a dictionary object');
  }

  const keys = new Set([...tables.values()].flatMap((table) => Object.keys(table)));
  for (const [lang, table] of tables) {
    for (const key of [...keys].sort()) {
      const path = `i18n.${lang}[${key}]`;
      if (!(key in table)) {
        add(path, 'key is missing');
      } else if (isBlank(table[key])) {
        add(path, 'expected a non-empty string');
      }
    }
  }

  for (const key of [...keys].sort()) {
    const sets = new Map<string, string>();
    for (const [lang, table] of tables) {
      if (!isBlank(table[key])) sets.set(lang, placeholders(table[key] as string));
    }
    if (new Set(sets.values()).size > 1) {
      const detail = [...sets].map(([lang, names]) => `${lang}: {${names}}`).join('; ');
      add(`i18n[${key}]`, `placeholders differ between languages (${detail})`);
    }
  }
  return issues;
}
