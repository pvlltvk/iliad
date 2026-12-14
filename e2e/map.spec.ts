import { readFileSync } from 'node:fs';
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

const catalogue = JSON.parse(readFileSync(new URL('../data/catalogue.json', import.meta.url), 'utf8')) as {
  contingents: { ships: number; people: { en: string } }[];
};
const catalogueShips = catalogue.contingents.reduce((sum, contingent) => sum + contingent.ships, 0);

test('at Book 1 the catalogue is locked and no catalogue text is in the page', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('iliad.book', '1'));
  await page.goto('/#/en/map');
  await waitForMap(page, places.length);
  await expect(page.getByTestId('catalogue-play')).toBeDisabled();
  await expect(page.getByTestId('catalogue-locked')).toContainText('after Book 2');
  await expect(page.getByTestId('catalogue-panel')).toHaveCount(0);
  await expect(page.getByTestId('catalogue-next')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText(catalogue.contingents[0]!.people.en);
});

test('at Book 24 next shows contingent 1 with its ships and a running total', async ({ page }) => {
  await page.goto('/#/en/map');
  await waitForMap(page, places.length);
  await page.getByTestId('catalogue-next').click();
  const panel = page.getByTestId('catalogue-panel');
  await expect(panel).toContainText(`1 / ${catalogue.contingents.length}`);
  await expect(panel).toContainText(String(catalogue.contingents[0]!.ships));
  await expect(panel).toContainText('Βοιωτοί');
  await expect(page.getByTestId('catalogue-wake')).toBeAttached();
  await expect(page.getByTestId('catalogue-total')).toHaveText(String(catalogue.contingents[0]!.ships));
  await page.getByTestId('catalogue-next').click();
  await expect(panel).toContainText(`2 / ${catalogue.contingents.length}`);
  await expect(page.getByTestId('catalogue-prev')).toBeEnabled();
});

test('show the whole fleet draws one route per contingent', async ({ page }) => {
  await page.goto('/#/en/map');
  await waitForMap(page, places.length);
  await page.getByTestId('catalogue-all').click();
  await expect(page.getByTestId('catalogue-route')).toHaveCount(catalogue.contingents.length);
  await expect(page.getByTestId('catalogue-total')).toHaveText(String(catalogueShips));
  await page.getByTestId('catalogue-all').click();
  await expect(page.getByTestId('catalogue-route')).toHaveCount(0);
  await expect(page.getByTestId('catalogue-panel')).toHaveCount(0);
});

test('with reduced motion each step shows its route at once and play steps on a timer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/en/map');
  await waitForMap(page, places.length);
  await page.getByTestId('catalogue-play').click();
  await expect(page.getByTestId('catalogue-panel')).toContainText(`1 / ${catalogue.contingents.length}`);
  await expect(page.getByTestId('catalogue-total')).toHaveText(String(catalogue.contingents[0]!.ships));
  await expect(page.getByTestId('catalogue-wake')).toBeAttached();
  await expect(page.getByTestId('catalogue-panel')).toContainText(`2 / ${catalogue.contingents.length}`, { timeout: 5000 });
  await page.getByTestId('catalogue-pause').click();
  await expect(page.getByTestId('catalogue-play')).toBeEnabled();
});

test('whole-fleet ship-count badges never overlap at 1280', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/#/en/map');
  await waitForMap(page, places.length);
  await page.getByTestId('catalogue-all').click();
  const badges = page.locator('[data-testid^="catalogue-badge-"]');
  await expect(badges).toHaveCount(catalogue.contingents.length);
  await expect
    .poll(async () => {
      const boxes = await badges.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect()));
      let overlaps = 0;
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!;
          const b = boxes[j]!;
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) overlaps++;
        }
      }
      return overlaps;
    })
    .toBe(0);
});
