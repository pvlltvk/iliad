import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import type { Lang } from '../src/data/types.ts';
import { characters, places } from './data.ts';
import { presetState, waitForGraph, waitForMap } from './support.ts';

const langs: Lang[] = ['en', 'ru', 'el'];

const cards = [
  { id: 'characters', path: 'characters' },
  { id: 'graph', path: 'graph' },
  { id: 'map', path: 'map' },
  { id: 'about', path: 'about' },
] as const;

const cardReady = {
  characters: (page: Page) =>
    expect(page.locator('[data-testid^="char-card-"]')).toHaveCount(characters.length),
  graph: waitForGraph,
  map: (page: Page) => waitForMap(page, places.length),
  about: (page: Page) =>
    expect(page.locator('[data-testid^="credits-source-"]').first()).toBeVisible(),
};

const proemGreek = 'μῆνιν ἄειδε θεὰ';
const proemTranslation: Record<Lang, string | null> = {
  en: 'Sing, O goddess, the anger of Achilles',
  ru: 'Гнев, богиня, воспой Ахиллеса',
  el: null,
};

const names = [
  ...new Set(
    characters.flatMap((c) => [c.name.en, c.name.ru, c.name.el, c.name.grc].map((n) => n.normalize('NFC'))),
  ),
];

function mentionedNames(text: string): string[] {
  const haystack = text.normalize('NFC').toLowerCase();
  return names.filter((name) => {
    const escaped = name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, 'u').test(haystack);
  });
}

test.describe('home route', () => {
  for (const lang of langs) {
    test(`#/${lang} renders home with the four link cards`, async ({ page }) => {
      await presetState(page, { book: 24 });
      await page.goto(`/#/${lang}`);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.getByTestId('home')).toBeVisible();
      await expect(page.getByTestId('not-found')).toHaveCount(0);
      await expect(page).toHaveURL(new RegExp(`#/${lang}$`));
      for (const { id, path } of cards) {
        await expect(page.getByTestId(`home-link-${id}`)).toHaveAttribute('href', `#/${lang}/${path}`);
      }
    });
  }

  for (const { id, path } of cards) {
    test(`clicking the ${id} card navigates to ${path}`, async ({ page }) => {
      await presetState(page, { book: 24 });
      await page.goto('/#/en');
      await expect(page.getByTestId('home')).toBeVisible();
      await page.getByTestId(`home-link-${id}`).click();
      await expect(page).toHaveURL(new RegExp(`#/en/${path}$`));
      await expect(page.getByTestId('home')).toHaveCount(0);
      await cardReady[id](page);
    });
  }

  test('root without a hash redirects to the fallback language home', async ({ page }) => {
    await presetState(page, { book: 24 });
    await page.goto('/');
    await expect(page).toHaveURL(/#\/en$/);
    await expect(page.getByTestId('home')).toBeVisible();
  });

  test('the header site title links to home', async ({ page }) => {
    await presetState(page, { book: 24 });
    await page.goto('/#/ru/about');
    const brand = page.locator('.site-header a.site-brand');
    await expect(brand).toHaveAttribute('href', '#/ru');
    await brand.click();
    await expect(page).toHaveURL(/#\/ru$/);
    await expect(page.getByTestId('home')).toBeVisible();
  });
});

test.describe('home at book 0 (no reading progress chosen)', () => {
  for (const lang of langs) {
    test(`#/${lang} has no proem and names no character`, async ({ page }) => {
      await page.goto(`/#/${lang}`);
      await expect(page.getByTestId('home')).toBeAttached();
      await expect(page.getByTestId('home-proem')).toHaveCount(0);
      const text = await page.getByTestId('home').evaluate((el) => el.textContent ?? '');
      expect(text.trim().length).toBeGreaterThan(0);
      expect(mentionedNames(text)).toEqual([]);
    });
  }

  test('choosing book 1 in the modal reveals the proem', async ({ page }) => {
    await page.goto('/#/en');
    await expect(page.getByTestId('home-proem')).toHaveCount(0);
    await page.getByTestId('book-option-1').click();
    await expect(page.getByTestId('home-proem')).toBeVisible();
  });
});

test.describe('home at book 1 or later', () => {
  for (const book of [1, 24]) {
    for (const lang of langs) {
      test(`#/${lang} at book ${book} shows the Greek proem and its translation`, async ({ page }) => {
        await presetState(page, { book });
        await page.goto(`/#/${lang}`);
        const proem = page.getByTestId('home-proem');
        await expect(proem).toBeVisible();
        const text = (await proem.evaluate((el) => el.textContent ?? '')).normalize('NFC').replace(/\s+/g, ' ');
        expect(text).toContain(proemGreek.normalize('NFC'));
        const translation = proemTranslation[lang];
        if (translation !== null) expect(text).toContain(translation);
        else expect(text.replace(proemGreek.normalize('NFC'), '').trim().length).toBeGreaterThan(0);
      });
    }
  }
});

test.describe('home layout', () => {
  for (const width of [375, 1440]) {
    test(`home has no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await presetState(page, { book: 24, lang: 'en' });
      await page.goto('/#/en');
      await expect(page.getByTestId('home')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
});

test.describe('home accessibility', () => {
  const cases = [
    { book: 24, lang: 'en' as const },
    { book: 1, lang: 'ru' as const },
    { book: 5, lang: 'el' as const },
  ];
  for (const { book, lang } of cases) {
    test(`home at book ${book} in ${lang} has no serious or critical axe violations`, async ({ page }) => {
      await presetState(page, { book, lang });
      await page.goto(`/#/${lang}`);
      await expect(page.getByTestId('home')).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      const blocking = violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(' ')) }));
      expect(blocking).toEqual([]);
    });
  }
});
