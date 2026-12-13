import { isLang, langFromBrowser, type Lang } from './lang.ts';

export const BOOK_KEY = 'iliad.book';
export const LANG_KEY = 'iliad.lang';
export const FINISHED = 24;

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function isBook(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= FINISHED;
}

/** Returns the stored book (an integer 1–24), or null when unset or invalid. */
export function readBook(storage: KeyValueStorage): number | null {
  const raw = storage.getItem(BOOK_KEY);
  if (raw === null || !/^\d{1,2}$/.test(raw)) return null;
  const book = Number(raw);
  return isBook(book) ? book : null;
}

/** Throws RangeError for anything other than an integer 1–24. */
export function writeBook(storage: KeyValueStorage, book: number): void {
  if (!isBook(book)) throw new RangeError(`book must be an integer 1–${FINISHED}, got ${book}`);
  storage.setItem(BOOK_KEY, String(book));
}

export function readLang(storage: KeyValueStorage): Lang | null {
  const raw = storage.getItem(LANG_KEY);
  return isLang(raw) ? raw : null;
}

export function writeLang(storage: KeyValueStorage, lang: Lang): void {
  storage.setItem(LANG_KEY, lang);
}

/** Route language wins, then the stored one, then the browser's preferred languages, then 'en'. */
export function resolveLang(routeLang: Lang | null, stored: Lang | null, browser: readonly string[]): Lang {
  return routeLang ?? stored ?? langFromBrowser(browser);
}

export interface AppState {
  book: number | null;
  lang: Lang;
}

export type Listener = (state: AppState, previous: AppState) => void;

export interface Store {
  get(): AppState;
  /** Persists and notifies; a no-op (no notification) when the value is unchanged. */
  setBook(book: number): void;
  setLang(lang: Lang): void;
  subscribe(listener: Listener): () => void;
}

export function createStore(storage: KeyValueStorage, initialLang: Lang): Store {
  let state: AppState = { book: readBook(storage), lang: initialLang };
  const listeners = new Set<Listener>();

  const update = (next: AppState): void => {
    const previous = state;
    state = next;
    for (const listener of listeners) listener(state, previous);
  };

  return {
    get: () => state,
    setBook(book) {
      writeBook(storage, book);
      if (book !== state.book) update({ ...state, book });
    },
    setLang(lang) {
      writeLang(storage, lang);
      if (lang !== state.lang) update({ ...state, lang });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
