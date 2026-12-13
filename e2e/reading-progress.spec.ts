import { test, expect } from '@playwright/test';
import { FINISHED } from './data.ts';
import { storedBook } from './support.ts';

test('first visit with empty storage shows the reading-progress modal', async ({ page }) => {
  await page.goto('/#/en/characters');
  await expect(page.getByTestId('book-modal')).toBeVisible();
});

test('modal offers books 1 to 24 and a finished option', async ({ page }) => {
  await page.goto('/#/en/characters');
  await expect(page.getByTestId('book-modal')).toBeVisible();
  for (let book = 1; book <= FINISHED; book++) {
    await expect(page.getByTestId(`book-option-${book}`)).toBeVisible();
  }
  await expect(page.getByTestId('book-option-finished')).toBeVisible();
});

test('choosing book 7 hides the modal and survives a reload', async ({ page }) => {
  await page.goto('/#/en/characters');
  await page.getByTestId('book-option-7').click();
  await expect(page.getByTestId('book-modal')).toBeHidden();
  expect(await storedBook(page)).toBe('7');

  await page.reload();
  await expect(page.getByTestId('book-select')).toHaveValue('7');
  await expect(page.getByTestId('book-modal')).toBeHidden();
});

test('choosing finished stores book 24', async ({ page }) => {
  await page.goto('/#/en/characters');
  await page.getByTestId('book-option-finished').click();
  await expect(page.getByTestId('book-modal')).toBeHidden();
  expect(await storedBook(page)).toBe('24');
  await expect(page.getByTestId('book-select')).toHaveValue('24');
});

test('modal cannot be dismissed with Escape', async ({ page }) => {
  await page.goto('/#/en/characters');
  await expect(page.getByTestId('book-modal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('book-modal')).toBeVisible();
  expect(await storedBook(page)).toBeNull();
});

test('modal stays on screen after a reload while no choice has been made', async ({ page }) => {
  await page.goto('/#/en/characters');
  await page.reload();
  await expect(page.getByTestId('book-modal')).toBeVisible();
});

test('a preset reading progress skips the modal', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('iliad.book', '12'));
  await page.goto('/#/en/characters');
  await expect(page.getByTestId('book-select')).toHaveValue('12');
  await expect(page.getByTestId('book-modal')).toBeHidden();
});
