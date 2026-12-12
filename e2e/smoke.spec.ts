import { test, expect, type Page } from '@playwright/test';

const notFound = (page: Page) => page.getByTestId('not-found');

function collectPageErrors(page: Page): Error[] {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  return errors;
}

test('root without a hash redirects to the English characters route', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/#\/en\/characters$/);
});

const validRoutes = [
  { hash: '#/en/characters', lang: 'en' },
  { hash: '#/ru/characters', lang: 'ru' },
  { hash: '#/el/characters', lang: 'el' },
  { hash: '#/en/graph', lang: 'en' },
  { hash: '#/en/map', lang: 'en' },
  { hash: '#/en/about', lang: 'en' },
];

for (const { hash, lang } of validRoutes) {
  test(`route ${hash} renders without not-found or page errors`, async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(`/${hash}`);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(notFound(page)).toHaveCount(0);
    await page.waitForLoadState('networkidle');
    expect(errors.map((error) => error.message)).toEqual([]);
  });

  test(`route ${hash} sets html lang to ${lang}`, async ({ page }) => {
    await page.goto(`/${hash}`);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
  });
}

const unknownRoutes = [
  { name: 'unknown page', hash: '#/en/nope' },
  { name: 'unknown language', hash: '#/xx/characters' },
  { name: 'extra path segments', hash: '#/en/characters/not-a-real-hero/extra' },
];

for (const { name, hash } of unknownRoutes) {
  test(`${name} (${hash}) shows not-found with a link back`, async ({ page }) => {
    await page.goto(`/${hash}`);
    await expect(notFound(page)).toBeVisible();
    await expect(notFound(page).locator('a[href^="#/"]').first()).toBeVisible();
  });
}

test('served HTML contains a non-empty noscript notice', async ({ request }) => {
  const response = await request.get('/');
  expect(response.ok()).toBe(true);
  const html = await response.text();
  const match = html.match(/<noscript[^>]*>([\s\S]*?)<\/noscript>/i);
  expect(match).not.toBeNull();
  const text = (match?.[1] ?? '').replace(/<[^>]*>/g, '').trim();
  expect(text.length).toBeGreaterThan(0);
});

test('changing the hash swaps the view without a full reload', async ({ page }) => {
  await page.goto('/#/en/characters');
  await expect(notFound(page)).toHaveCount(0);
  await page.evaluate(() => {
    (window as unknown as { __marker: number }).__marker = 1;
  });

  await page.evaluate(() => {
    location.hash = '#/en/nope';
  });

  await expect(notFound(page)).toBeVisible();
  const marker = await page.evaluate(() => (window as unknown as { __marker?: number }).__marker);
  expect(marker).toBe(1);
});
