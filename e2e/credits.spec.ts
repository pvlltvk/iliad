import { test, expect } from '@playwright/test';
import { characters, sources } from './data.ts';
import { presetState } from './support.ts';

test.beforeEach(async ({ page }) => {
  await presetState(page, { book: 24, lang: 'en' });
});

test('about lists one entry per source in sources.json', async ({ page }) => {
  await page.goto('/#/en/about');
  await expect(page.locator('[data-testid^="credits-source-"]')).toHaveCount(sources.length);
  for (const { id } of sources) {
    await expect(page.getByTestId(`credits-source-${id}`)).toBeVisible();
  }
});

test('about lists one image credit per character', async ({ page }) => {
  await page.goto('/#/en/about');
  await expect(page.locator('[data-testid^="credits-image-"]')).toHaveCount(characters.length);
  for (const { id } of characters) {
    await expect(page.getByTestId(`credits-image-${id}`)).toBeVisible();
  }
});

test('each source entry shows its license', async ({ page }) => {
  await page.goto('/#/en/about');
  for (const source of sources) {
    await expect(page.getByTestId(`credits-source-${source.id}`)).toContainText(source.license);
  }
});

test('each image credit shows its attribution', async ({ page }) => {
  await page.goto('/#/en/about');
  for (const c of characters) {
    await expect(page.getByTestId(`credits-image-${c.id}`)).toContainText(c.image.credit);
  }
});
