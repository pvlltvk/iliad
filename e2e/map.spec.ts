import { test, expect } from '@playwright/test';
import { MAX_PLACES, MIN_PLACES, character, places } from './data.ts';
import { presetState, waitForMap } from './support.ts';

test.beforeEach(async ({ page }) => {
  await presetState(page, { book: 24, lang: 'en' });
});

test('renders one marker per place in places.json', async ({ page }) => {
  await page.goto('/#/en/map');
  await waitForMap(page, places.length);
  for (const { id } of places) {
    await expect(page.getByTestId(`map-marker-${id}`)).toBeAttached();
  }
});

test('the place count is between 35 and 45', () => {
  expect(places.length).toBeGreaterThanOrEqual(MIN_PLACES);
  expect(places.length).toBeLessThanOrEqual(MAX_PLACES);
});

test('a marker popup lists a linked character', async ({ page }) => {
  const place = places.find((p) => p.characters.length > 0);
  expect(place).toBeDefined();
  const linked = place!.characters.map((link) => character(link.id).name.en);

  await page.goto('/#/en/map');
  await waitForMap(page, places.length);
  await page.getByTestId(`map-marker-${place!.id}`).click();
  const popup = page.locator('.leaflet-popup-content');
  await expect(popup).toBeVisible();
  await expect(popup).toContainText(new RegExp(linked.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')));
});

test('with tile requests aborted, enabling tiles shows the notice and keeps the markers', async ({ page }) => {
  let abortedTileRequests = 0;
  await page.route('**/tiles/**', (route) => {
    abortedTileRequests++;
    return route.abort();
  });

  await page.goto('/#/en/map');
  await waitForMap(page, places.length);
  await page.getByTestId('tiles-toggle').check();

  await expect.poll(() => abortedTileRequests).toBeGreaterThan(0);
  await expect(page.getByTestId('tiles-error-notice')).toBeVisible();
  await expect(page.locator('[data-testid^="map-marker-"]')).toHaveCount(places.length);
});

test('the tile notice is not shown while the overlay is off', async ({ page }) => {
  await page.goto('/#/en/map');
  await waitForMap(page, places.length);
  await expect(page.getByTestId('tiles-toggle')).not.toBeChecked();
  await expect(page.getByTestId('tiles-error-notice')).toBeHidden();
});
