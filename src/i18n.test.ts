import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LANGS } from './lang.ts';
import type { Lang } from './lang.ts';
import { MESSAGES, localizedSpan, pickL10n, resolveMessage, t } from './i18n.ts';
import type { Messages } from './i18n.ts';

const keysOf = (lang: Lang): string[] => Object.keys(MESSAGES[lang]).sort();
const placeholders = (value: string): string[] => [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();
const entries = (lang: Lang): [string, string][] => Object.entries(MESSAGES[lang]) as [string, string][];

const UNTRANSLATED_PREFIXES = ['lang.'];
const isAllowlisted = (key: string): boolean => UNTRANSLATED_PREFIXES.some((prefix) => key.startsWith(prefix));

describe('dictionary parity', () => {
  it.each(['ru', 'el'] as const)('%s has exactly the same keys as en', (lang) => {
    expect(keysOf(lang)).toEqual(keysOf('en'));
  });

  it.each(LANGS)('%s values are all non-blank strings', (lang) => {
    for (const [key, value] of entries(lang)) {
      expect(typeof value, `${lang}:${key}`).toBe('string');
      expect(value.trim(), `${lang}:${key}`).not.toBe('');
    }
  });

  it.each(['ru', 'el'] as const)('%s uses the same placeholders as en for every key', (lang) => {
    for (const [key, value] of entries('en')) {
      const other = MESSAGES[lang][key as keyof Messages] ?? '';
      expect(placeholders(other), `${lang}:${key}`).toEqual(placeholders(value));
    }
  });

  it('ru values contain Cyrillic except allowlisted keys', () => {
    for (const [key, value] of entries('ru')) {
      if (isAllowlisted(key)) continue;
      expect(value, key).toMatch(/\p{Script=Cyrillic}/u);
    }
  });

  it('el values contain Greek letters except allowlisted keys', () => {
    for (const [key, value] of entries('el')) {
      if (isAllowlisted(key)) continue;
      expect(value, key).toMatch(/\p{Script=Greek}/u);
    }
  });
});

describe('resolveMessage', () => {
  it.each([
    ['en', 'Finished'],
    ['ru', 'Прочитано'],
    ['el', 'Τελείωσα'],
  ] as const)('returns the %s text without fallback', (lang, text) => {
    expect(resolveMessage(lang, 'book.finished')).toEqual({ text, fallback: false });
  });

  it.each([
    ['en', 'Book 16'],
    ['ru', 'Песнь 16'],
    ['el', 'Ραψωδία 16'],
  ] as const)('substitutes params in %s', (lang, text) => {
    expect(resolveMessage(lang, 'book.label', { n: 16 })).toEqual({ text, fallback: false });
  });

  it('accepts string params as well as numbers', () => {
    expect(resolveMessage('en', 'book.label', { n: '7' }).text).toBe('Book 7');
    expect(resolveMessage('en', 'book.label', { n: 0 }).text).toBe('Book 0');
  });

  it('substitutes several different placeholders in one message', () => {
    expect(resolveMessage('en', 'spoiler.hiddenCount', { count: 3, n: 5 }).text).toBe('3 more after Book 5');
  });

  it('leaves a placeholder untouched when its param is not given', () => {
    expect(resolveMessage('en', 'book.label').text).toBe('Book {n}');
    expect(resolveMessage('en', 'book.label', {}).text).toBe('Book {n}');
    expect(resolveMessage('en', 'spoiler.hiddenCount', { count: 3 }).text).toBe('3 more after Book {n}');
  });

  it('ignores params that match no placeholder', () => {
    expect(resolveMessage('en', 'book.finished', { n: 1 }).text).toBe('Finished');
  });

  it('falls back to English when the language lacks the key', () => {
    const messages = { en: { 'book.label': 'Book {n}' }, ru: {}, el: {} } as Record<Lang, Messages>;
    expect(resolveMessage('ru', 'book.label', { n: 2 }, messages)).toEqual({ text: 'Book 2', fallback: true });
  });

  it('does not flag fallback when English itself is requested and present', () => {
    const messages = { en: { 'book.label': 'Book {n}' }, ru: {}, el: {} } as Record<Lang, Messages>;
    expect(resolveMessage('en', 'book.label', { n: 2 }, messages)).toEqual({ text: 'Book 2', fallback: false });
  });

  it('returns the key itself with fallback when even English lacks it', () => {
    const messages = { en: {}, ru: {}, el: {} } as Record<Lang, Messages>;
    expect(resolveMessage('ru', 'book.label', { n: 2 }, messages)).toEqual({ text: 'book.label', fallback: true });
  });
});

describe('t', () => {
  it.each(LANGS)('returns the resolved text in %s', (lang) => {
    expect(t(lang, 'book.label', { n: 3 })).toBe(resolveMessage(lang, 'book.label', { n: 3 }).text);
    expect(t(lang, 'book.label', { n: 3 })).toContain('3');
  });

  it('works without params', () => {
    expect(t('ru', 'nav.map')).toBe('Карта');
  });
});

describe('pickL10n', () => {
  it('returns the requested language without fallback', () => {
    expect(pickL10n({ en: 'Hello', ru: 'Привет', el: 'Γεια' }, 'ru')).toEqual({ text: 'Привет', fallback: false });
    expect(pickL10n({ en: 'Hello' }, 'en')).toEqual({ text: 'Hello', fallback: false });
  });

  it('falls back to English when the requested value is missing', () => {
    expect(pickL10n({ en: 'Hello' }, 'el')).toEqual({ text: 'Hello', fallback: true });
  });

  it('falls back to English when the requested value is empty or whitespace-only', () => {
    expect(pickL10n({ en: 'Hello', ru: '' }, 'ru')).toEqual({ text: 'Hello', fallback: true });
    expect(pickL10n({ en: 'Hello', ru: '  \n\t ' }, 'ru')).toEqual({ text: 'Hello', fallback: true });
  });

  it('returns empty text with fallback for undefined input', () => {
    expect(pickL10n(undefined, 'ru')).toEqual({ text: '', fallback: true });
  });

  it('returns empty text with fallback when both the language and English are missing', () => {
    expect(pickL10n({ el: 'Γεια' }, 'ru')).toEqual({ text: '', fallback: true });
    expect(pickL10n({ en: ' ', ru: '' }, 'ru')).toEqual({ text: '', fallback: true });
  });
});

class FakeElement {
  readonly attributes = new Map<string, string>();
  textContent = '';
  readonly classList = {
    add: (...names: string[]) => {
      const current = new Set(this.classNames());
      for (const name of names) current.add(name);
      this.attributes.set('class', [...current].join(' '));
    },
    contains: (name: string) => this.classNames().includes(name),
  };

  readonly tagName: string;

  constructor(tagName: string) {
    this.tagName = tagName;
  }

  private classNames(): string[] {
    return (this.attributes.get('class') ?? '').split(/\s+/).filter(Boolean);
  }

  get className(): string {
    return this.attributes.get('class') ?? '';
  }

  set className(value: string) {
    this.attributes.set('class', value);
  }

  get title(): string {
    return this.attributes.get('title') ?? '';
  }

  set title(value: string) {
    this.attributes.set('title', value);
  }

  get lang(): string {
    return this.attributes.get('lang') ?? '';
  }

  set lang(value: string) {
    this.attributes.set('lang', value);
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, String(value));
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attributes.has(name);
  }
}

describe('localizedSpan', () => {
  const globals = globalThis as { document?: unknown };
  let original: unknown;

  beforeEach(() => {
    original = globals.document;
    globals.document = { createElement: (tag: string) => new FakeElement(tag) };
  });

  afterEach(() => {
    if (original === undefined) delete globals.document;
    else globals.document = original;
  });

  const spanOf = (resolved: { text: string; fallback: boolean }, lang: Lang): FakeElement =>
    localizedSpan(resolved, lang) as unknown as FakeElement;

  it('renders a non-fallback span with the text, no fallback class and no lang attribute', () => {
    const span = spanOf({ text: 'Гнев', fallback: false }, 'ru');
    expect(span.tagName.toLowerCase()).toBe('span');
    expect(span.textContent).toBe('Гнев');
    expect(span.classList.contains('i18n-fallback')).toBe(false);
    expect(span.hasAttribute('lang')).toBe(false);
  });

  it.each(LANGS)('marks a fallback span for %s with class, lang="en" and a localized title', (lang) => {
    const span = spanOf({ text: 'Wrath', fallback: true }, lang);
    expect(span.textContent).toBe('Wrath');
    expect(span.classList.contains('i18n-fallback')).toBe(true);
    expect(span.getAttribute('lang')).toBe('en');
    expect(span.getAttribute('title')).toBe(t(lang, 'badge.fallback'));
    expect(span.getAttribute('title')).not.toBe('');
  });
});
