import { describe, expect, it } from 'vitest';
import { resolveHash, toHash } from './router.ts';

describe('resolveHash', () => {
  it('redirects the empty hash to the home page in the fallback language', () => {
    expect(resolveHash('', 'ru')).toEqual({ redirect: '#/ru' });
    expect(resolveHash('#/', 'el')).toEqual({ redirect: '#/el' });
  });

  it('renders home for a bare language segment, with or without a trailing slash', () => {
    expect(resolveHash('#/en', 'ru')).toEqual({ route: { view: 'home', lang: 'en' } });
    expect(resolveHash('#/en/', 'ru')).toEqual({ route: { view: 'home', lang: 'en' } });
  });

  it('still resolves the other views', () => {
    expect(resolveHash('#/en/graph', 'en')).toEqual({ route: { view: 'graph', lang: 'en' } });
    expect(resolveHash('#/ru/books', 'en')).toEqual({ route: { view: 'books', lang: 'ru' } });
    expect(resolveHash('#/en/books/1', 'en')).toEqual({ route: { view: 'not-found', lang: 'en' } });
    expect(resolveHash('#/en/nowhere', 'en')).toEqual({ route: { view: 'not-found', lang: 'en' } });
  });
});

describe('toHash', () => {
  it('writes home as the bare language hash', () => {
    expect(toHash({ view: 'home', lang: 'el' })).toBe('#/el');
  });

  it('writes books as a plain view hash', () => {
    expect(toHash({ view: 'books', lang: 'ru' })).toBe('#/ru/books');
  });
});
