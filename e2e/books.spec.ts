import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';
import type { Lang } from '../src/data/types.ts';
import { books, characters } from './data.ts';
import { presetState } from './support.ts';

const BOOK = 5;
const ALL = Array.from({ length: 24 }, (_, i) => i + 1);

function entry(n: number) {
  const found = books.find((b) => b.book === n);
  if (!found) throw new Error(`data/books.json has no book ${n}`);
  return found;
}

test.describe('books page at book 5', () => {
  test.beforeEach(async ({ page }) => {
    await presetState(page, { book: BOOK, lang: 'en' });
    await page.goto('/#/en/books');
    await expect(page.getByTestId('books')).toBeVisible();
  });

  test('lists 24 entries; books 1-5 are shown in full and 6-24 are locked', async ({ page }) => {
    await expect(page.locator('[data-testid^="book-entry-"], [data-testid^="book-locked-"]')).toHaveCount(24);
    await expect(page.locator('[data-testid^="book-entry-"]')).toHaveCount(BOOK);
    for (const n of ALL) {
      if (n <= BOOK) {
        const item = page.getByTestId(`book-entry-${n}`);
        await expect(item).toBeVisible();
        await expect(page.getByTestId(`book-title-${n}`)).toHaveText(entry(n).title.en);
        await expect(page.getByTestId(`book-title-grc-${n}`)).toHaveText(entry(n).title.grc);
        await expect(page.getByTestId(`book-summary-${n}`)).toHaveText(entry(n).summary.en);
        await expect(page.getByTestId(`book-locked-${n}`)).toHaveCount(0);
      } else {
        await expect(page.getByTestId(`book-locked-${n}`)).toBeVisible();
        await expect(page.getByTestId(`book-entry-${n}`)).toHaveCount(0);
      }
    }
  });

  test('locked entries hold no title, summary or chip text in the DOM', async ({ page }) => {
    const lockedHtml = await page.locator('[data-testid^="book-locked-"]').evaluateAll((items) =>
      items.map((item) => item.textContent ?? ''),
    );
    expect(lockedHtml).toHaveLength(24 - BOOK);
    for (const [index, content] of lockedHtml.entries()) {
      const n = BOOK + 1 + index;
      expect(content).toContain(`Book ${n}`);
      expect(content).toContain('Not read yet');
      expect(content).not.toContain(entry(n).title.en);
      expect(content).not.toContain(entry(n).title.grc);
      expect(content).not.toContain(entry(n).summary.en.slice(0, 40));
    }
    await expect(page.locator('[data-testid^="book-locked-"] a')).toHaveCount(0);
    const html = await page.getByTestId('books').innerHTML();
    for (const n of ALL.filter((b) => b > BOOK)) {
      expect(html).not.toContain(entry(n).title.en);
      expect(html).not.toContain(entry(n).title.grc);
    }
  });

  test('marks the current reading position', async ({ page }) => {
    const current = page.getByTestId(`book-entry-${BOOK}`);
    await expect(current).toHaveAttribute('aria-current', 'location');
    await expect(current).toContainText('Where you stopped');
    await expect(page.locator('[aria-current="location"]')).toHaveCount(1);
  });

  test('character and place chips link to their pages', async ({ page }) => {
    const { characters: ids, places: placeIds } = entry(1);
    expect(ids.length).toBeGreaterThan(0);
    expect(placeIds.length).toBeGreaterThan(0);
    for (const id of ids) {
      await expect(page.getByTestId(`book-characters-1-${id}`)).toHaveAttribute('href', `#/en/characters/${id}`);
    }
    for (const id of placeIds) {
      await expect(page.getByTestId(`book-places-1-${id}`)).toHaveAttribute('href', `#/en/map/${id}`);
    }
    const first = ids[0] ?? '';
    await page.getByTestId(`book-characters-1-${first}`).click();
    await expect(page).toHaveURL(new RegExp(`#/en/characters/${first}$`));
    await expect(page.getByTestId(`profile-${first}`)).toBeVisible();
  });

  test('chips name only characters met by that book', async ({ page }) => {
    for (const n of ALL.filter((b) => b <= BOOK)) {
      for (const id of entry(n).characters) {
        const found = characters.find((c) => c.id === id);
        expect(found?.firstBook ?? 99, `${id} in book ${n}`).toBeLessThanOrEqual(n);
        await expect(page.getByTestId(`book-characters-${n}-${id}`)).toBeVisible();
      }
    }
  });

  test('has no serious or critical axe violations', async ({ page }) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    const blocking = violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(' ')) }));
    expect(blocking).toEqual([]);
  });
});

test.describe('books page at book 0 and book 24', () => {
  test('with no reading progress chosen, all 24 are locked', async ({ page }) => {
    await page.goto('/#/en/books');
    await expect(page.getByTestId('books')).toBeAttached();
    await expect(page.locator('[data-testid^="book-locked-"]')).toHaveCount(24);
    await expect(page.locator('[data-testid^="book-entry-"]')).toHaveCount(0);
    const text = await page.getByTestId('books').evaluate((el) => el.textContent ?? '');
    for (const { title } of books) expect(text).not.toContain(title.en);
  });

  test('choosing a book in the modal unlocks entries up to it', async ({ page }) => {
    await page.goto('/#/en/books');
    await page.getByTestId('book-option-3').click();
    await expect(page.locator('[data-testid^="book-entry-"]')).toHaveCount(3);
    await expect(page.locator('[data-testid^="book-locked-"]')).toHaveCount(21);
  });

  test('at book 24 every entry is shown in full', async ({ page }) => {
    await presetState(page, { book: 24, lang: 'en' });
    await page.goto('/#/en/books');
    await expect(page.locator('[data-testid^="book-entry-"]')).toHaveCount(24);
    await expect(page.locator('[data-testid^="book-locked-"]')).toHaveCount(0);
  });

  test('moving the reading marker re-locks later books', async ({ page }) => {
    await presetState(page, { book: 24, lang: 'en' });
    await page.goto('/#/en/books');
    await expect(page.locator('[data-testid^="book-entry-"]')).toHaveCount(24);
    await page.getByTestId('book-select').selectOption('2');
    await expect(page.locator('[data-testid^="book-entry-"]')).toHaveCount(2);
    await expect(page.getByTestId('book-locked-3')).toBeVisible();
  });
});

test.describe('books page in each language', () => {
  for (const lang of ['en', 'ru', 'el'] as Lang[]) {
    test(`#/${lang}/books renders the title of book 1 in ${lang}`, async ({ page }) => {
      await presetState(page, { book: 2, lang });
      await page.goto(`/#/${lang}/books`);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.getByTestId('book-title-1')).toHaveText(entry(1).title[lang].normalize('NFC'));
      await expect(page.getByTestId('book-summary-1')).toHaveText(entry(1).summary[lang].normalize('NFC'));
      await expect(page.getByTestId('book-locked-3')).toBeVisible();
    });
  }
});

test.describe('books page at 390 px', () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test('has no horizontal overflow', async ({ page }) => {
    await presetState(page, { book: 24, lang: 'en' });
    await page.goto('/#/en/books');
    await expect(page.locator('[data-testid^="book-entry-"]')).toHaveCount(24);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe('navigation to the books page', () => {
  test.beforeEach(async ({ page }) => {
    await presetState(page, { book: 24, lang: 'en' });
  });

  test('the header link opens the books page', async ({ page }) => {
    await page.goto('/#/en/characters');
    await page.getByTestId('nav-books').click();
    await expect(page).toHaveURL(/#\/en\/books$/);
    await expect(page.getByTestId('books')).toBeVisible();
    await expect(page.getByTestId('nav-books')).toHaveAttribute('aria-current', 'page');
  });

  test('the home card opens the books page', async ({ page }) => {
    await page.goto('/#/en');
    await expect(page.getByTestId('home-link-books')).toHaveAttribute('href', '#/en/books');
    await page.getByTestId('home-link-books').click();
    await expect(page).toHaveURL(/#\/en\/books$/);
    await expect(page.getByTestId('books')).toBeVisible();
  });
});
