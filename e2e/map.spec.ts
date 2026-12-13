import { test, expect } from '@playwright/test';
import { MAX_PLACES, MIN_PLACES, character, places, visibleLinks } from './data.ts';
import { openPlacePopup, popupCharacterLinks, presetState, waitForMap } from './support.ts';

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

test('every popup lists exactly its linked characters with their profile links', async ({ page }) => {
  expect(places.some((p) => p.characters.length > 0)).toBe(true);
  await page.goto('/#/en/map');
  await waitForMap(page, places.length);
  for (const place of places) {
    const popup = await openPlacePopup(page, place.id);
    const expected = visibleLinks(place, 24).map((link) => ({
      name: character(link.id).name.en,
      href: `#/en/characters/${link.id}`,
    }));
    expect(await popupCharacterLinks(popup), place.id).toEqual(expected);
  }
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

  const troy = page.getByTestId('map-marker-troy');
  await expect(troy).toBeVisible();
  await expect(troy.locator('.place-marker__dot')).toBeVisible();
  await expect(troy.locator('.place-marker__label')).toHaveText(places.find((p) => p.id === 'troy')!.name.en);
  await expect(page.locator('.place-marker__label:visible').first()).toHaveText(/\S/);

  await expect
    .poll(() =>
      page
        .locator('.leaflet-overlay-pane path')
        .evaluateAll((paths) => paths.filter((p) => (p.getAttribute('d') ?? '').length > 20).length),
    )
    .toBeGreaterThan(0);

  const popup = await openPlacePopup(page, 'troy');
  await expect(popup).toBeVisible();
  await expect(popup.locator('h3')).toHaveText(places.find((p) => p.id === 'troy')!.name.en);
});

test('the tile notice is not shown while the overlay is off', async ({ page }) => {
  await page.goto('/#/en/map');
  await waitForMap(page, places.length);
  await expect(page.getByTestId('tiles-toggle')).not.toBeChecked();
  await expect(page.getByTestId('tiles-error-notice')).toBeHidden();
});
