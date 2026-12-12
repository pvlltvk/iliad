import { beforeEach, describe, expect, it, vi } from 'vitest';
import { langFromBrowser } from './lang.ts';
import { BOOK_KEY, FINISHED, LANG_KEY, createStore, readBook, readLang, resolveLang, writeBook, writeLang } from './state.ts';
import type { KeyValueStorage } from './state.ts';

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, String(value)),
    removeItem: (key) => void data.delete(key),
  };
}

describe('readBook', () => {
  it('returns null when nothing is stored', () => {
    expect(readBook(memoryStorage())).toBeNull();
  });

  it.each(['0', '25', '1.5', 'abc', ''])('returns null for the stored value %j', (value) => {
    expect(readBook(memoryStorage({ [BOOK_KEY]: value }))).toBeNull();
  });

  it.each([
    ['1', 1],
    ['24', 24],
  ])('returns the number for the stored value %j', (value, expected) => {
    expect(readBook(memoryStorage({ [BOOK_KEY]: value }))).toBe(expected);
  });
});

describe('writeBook', () => {
  it('persists the book under BOOK_KEY', () => {
    const storage = memoryStorage();
    writeBook(storage, 7);
    expect(storage.getItem(BOOK_KEY)).toBe('7');
    expect(readBook(storage)).toBe(7);
  });

  it('accepts the finished book', () => {
    const storage = memoryStorage();
    writeBook(storage, FINISHED);
    expect(readBook(storage)).toBe(24);
  });

  it.each([0, 25, 2.5, NaN])('throws RangeError for %s and stores nothing', (book) => {
    const storage = memoryStorage();
    expect(() => writeBook(storage, book)).toThrow(RangeError);
    expect(storage.getItem(BOOK_KEY)).toBeNull();
  });
});

describe('readLang and writeLang', () => {
  it('returns null when nothing is stored', () => {
    expect(readLang(memoryStorage())).toBeNull();
  });

  it.each(['en', 'ru', 'el'] as const)('round-trips %s under LANG_KEY', (lang) => {
    const storage = memoryStorage();
    writeLang(storage, lang);
    expect(storage.getItem(LANG_KEY)).toBe(lang);
    expect(readLang(storage)).toBe(lang);
  });

  it.each(['de', ''])('returns null for the invalid stored value %j', (value) => {
    expect(readLang(memoryStorage({ [LANG_KEY]: value }))).toBeNull();
  });
});

describe('resolveLang', () => {
  it('prefers the route over the stored and browser languages', () => {
    expect(resolveLang('el', 'ru', ['en-US'])).toBe('el');
  });

  it('prefers the stored language over the browser languages', () => {
    expect(resolveLang(null, 'ru', ['el'])).toBe('ru');
  });

  it.each([
    [['ru-RU'], 'ru'],
    [['el'], 'el'],
    [['de-DE', 'el-GR'], 'el'],
    [['fr'], 'en'],
    [[], 'en'],
  ] as const)('falls back to the browser languages %j giving %s', (browser, expected) => {
    expect(resolveLang(null, null, browser)).toBe(expected);
    expect(langFromBrowser(browser)).toBe(expected);
  });
});

describe('createStore', () => {
  let storage: KeyValueStorage;

  beforeEach(() => {
    storage = memoryStorage();
  });

  it('starts with a null book when none is stored', () => {
    expect(createStore(storage, 'en').get()).toEqual({ book: null, lang: 'en' });
  });

  it('starts with the stored book and the initial language', () => {
    storage = memoryStorage({ [BOOK_KEY]: '9' });
    expect(createStore(storage, 'ru').get()).toEqual({ book: 9, lang: 'ru' });
  });

  it('persists a new book and notifies subscribers with the state and the previous state', () => {
    const store = createStore(storage, 'en');
    const listener = vi.fn();
    store.subscribe(listener);
    store.setBook(5);
    expect(storage.getItem(BOOK_KEY)).toBe('5');
    expect(store.get().book).toBe(5);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({ book: 5, lang: 'en' }, { book: null, lang: 'en' });
  });

  it('does not notify when the book is set to the same value', () => {
    const store = createStore(storage, 'en');
    store.setBook(5);
    const listener = vi.fn();
    store.subscribe(listener);
    store.setBook(5);
    expect(listener).not.toHaveBeenCalled();
  });

  it('persists a new language and notifies subscribers with the state and the previous state', () => {
    const store = createStore(storage, 'en');
    const listener = vi.fn();
    store.subscribe(listener);
    store.setLang('el');
    expect(storage.getItem(LANG_KEY)).toBe('el');
    expect(store.get().lang).toBe('el');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({ book: null, lang: 'el' }, { book: null, lang: 'en' });
  });

  it('does not notify when the language is set to the same value', () => {
    const store = createStore(storage, 'en');
    const listener = vi.fn();
    store.subscribe(listener);
    store.setLang('en');
    expect(listener).not.toHaveBeenCalled();
  });

  it('stops notifying a listener after it unsubscribes', () => {
    const store = createStore(storage, 'en');
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    unsubscribe();
    store.setBook(3);
    store.setLang('ru');
    expect(listener).not.toHaveBeenCalled();
  });

  it('notifies every subscriber', () => {
    const store = createStore(storage, 'en');
    const first = vi.fn();
    const second = vi.fn();
    store.subscribe(first);
    store.subscribe(second);
    store.setBook(2);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it.each([0, 25, 2.5, NaN])('throws RangeError for book %s and leaves the state unchanged', (book) => {
    const store = createStore(storage, 'en');
    store.setBook(4);
    const listener = vi.fn();
    store.subscribe(listener);
    expect(() => store.setBook(book)).toThrow(RangeError);
    expect(store.get()).toEqual({ book: 4, lang: 'en' });
    expect(storage.getItem(BOOK_KEY)).toBe('4');
    expect(listener).not.toHaveBeenCalled();
  });
});
