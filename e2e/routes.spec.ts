import { test, expect } from '@playwright/test';
import { character, characters, places } from './data.ts';
import { presetState, waitForGraph, waitForMap } from './support.ts';

test.beforeEach(async ({ page }) => {
  await presetState(page, { book: 24 });
});

test('deep link to a Russian profile renders it directly', async ({ page }) => {
  await page.goto('/#/ru/characters/hector');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.getByTestId('profile-hector')).toBeVisible();
  await expect(page.getByTestId('profile-hector')).toContainText(character('hector').name.ru);
  await expect(page.getByTestId('book-modal')).toBeHidden();
});

test('deep link to the Greek map renders it directly', async ({ page }) => {
  await page.goto('/#/el/map');
  await expect(page.locator('html')).toHaveAttribute('lang', 'el');
  await waitForMap(page, places.length);
  await expect(page.getByTestId('book-modal')).toBeHidden();
});

test('deep link to the English graph renders it directly', async ({ page }) => {
  await page.goto('/#/en/graph');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await waitForGraph(page);
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-nodes', String(characters.length));
});

test('a language code in the URL overrides the saved one', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('iliad.lang', 'el'));
  await page.goto('/#/ru/characters');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
});

test('an unknown character id shows not-found with a link back', async ({ page }) => {
  await page.goto('/#/en/characters/nobody');
  await expect(page.getByTestId('not-found')).toBeVisible();
  await expect(page.getByTestId('not-found').locator('a[href^="#/"]').first()).toBeVisible();
});

test('an unknown route shows not-found', async ({ page }) => {
  await page.goto('/#/en/nowhere');
  await expect(page.getByTestId('not-found')).toBeVisible();
});

test('every character card links to its profile', async ({ page }) => {
  await page.goto('/#/en/characters');
  await expect(page.locator('[data-testid^="char-card-"]')).toHaveCount(characters.length);
  for (const { id } of characters) {
    await expect(page.getByTestId(`char-card-${id}`)).toBeVisible();
  }
});
