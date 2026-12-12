import { test, expect } from '@playwright/test';
import { characters, textLength } from './data.ts';
import { presetState, selectBook } from './support.ts';

const SCROLL_TARGET = 400;
const TOLERANCE = 50;

const longest = characters
  .filter((c) => c.fate.book > 5)
  .sort((a, b) => textLength(b) - textLength(a))[0];

test.use({ viewport: { width: 375, height: 600 } });

async function scrollDown(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate((y) => window.scrollTo(0, y), SCROLL_TARGET);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(SCROLL_TARGET - TOLERANCE);
}

async function expectScrollKept(page: import('@playwright/test').Page): Promise<void> {
  const scrollY = await page.evaluate(() => window.scrollY);
  expect(Math.abs(scrollY - SCROLL_TARGET)).toBeLessThanOrEqual(TOLERANCE);
}

test('changing the book keeps the scroll position on a long profile', async ({ page }) => {
  expect(longest).toBeDefined();
  await presetState(page, { book: 5, lang: 'en' });
  await page.goto(`/#/en/characters/${longest!.id}`);
  const profile = page.getByTestId(`profile-${longest!.id}`);
  await expect(profile).toBeVisible();
  await expect(profile).not.toContainText(longest!.fate.text.en);

  await scrollDown(page);
  await selectBook(page, 24);
  await expect(profile).toContainText(longest!.fate.text.en);
  await expectScrollKept(page);
});

test('changing the language keeps the scroll position on a long profile', async ({ page }) => {
  expect(longest).toBeDefined();
  await presetState(page, { book: 24, lang: 'en' });
  await page.goto(`/#/en/characters/${longest!.id}`);
  const profile = page.getByTestId(`profile-${longest!.id}`);
  await expect(profile).toBeVisible();

  await scrollDown(page);
  await page.getByTestId('lang-ru').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(profile).toContainText(longest!.name.ru);
  await expectScrollKept(page);
});
