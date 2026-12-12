import { test, expect } from '@playwright/test';
import {
  character,
  hiddenTexts,
  places,
  relations,
  visibleCharacters,
  visibleRelations,
} from './data.ts';
import { canvasCounts, presetState, selectBook, waitForGraph, waitForMap } from './support.ts';

const BOOK = 5;

test.describe('profile at book 5', () => {
  test.beforeEach(async ({ page }) => {
    await presetState(page, { book: BOOK, lang: 'en' });
  });

  test("Patroclus' profile contains no text from book 16 or later", async ({ page }) => {
    const hidden = hiddenTexts(character('patroclus'), BOOK, 'en').filter((text) => text.trim() !== '');
    const patroclus = character('patroclus');
    expect(patroclus.fate.book).toBeGreaterThanOrEqual(16);
    expect(hidden).toContain(patroclus.fate.text.en);

    await page.goto('/#/en/characters/patroclus');
    const profile = page.getByTestId('profile-patroclus');
    await expect(profile).toBeVisible();
    for (const text of hidden) {
      await expect(profile, `leaked: ${text}`).not.toContainText(text);
    }
  });

  test("Patroclus' profile shows spoiler placeholders for hidden items", async ({ page }) => {
    await page.goto('/#/en/characters/patroclus');
    const profile = page.getByTestId('profile-patroclus');
    await expect(profile).toBeVisible();
    await expect(profile.getByTestId('spoiler-placeholder').first()).toBeVisible();
  });

  test('switching to finished reveals the fate of Patroclus', async ({ page }) => {
    const { fate } = character('patroclus');
    await page.goto('/#/en/characters/patroclus');
    const profile = page.getByTestId('profile-patroclus');
    await expect(profile).toBeVisible();
    await expect(profile).not.toContainText(fate.text.en);

    await selectBook(page, 24);
    await expect(profile).toContainText(fate.text.en);
  });
});

test.describe('graph at book 5', () => {
  test.beforeEach(async ({ page }) => {
    await presetState(page, { book: BOOK, lang: 'en' });
  });

  test('the Hector to Patroclus killed edge exists in the data and is later than book 5', () => {
    const killed = relations.find(
      (rel) => rel.type === 'killed' && rel.from === 'hector' && rel.to === 'patroclus',
    );
    expect(killed).toBeDefined();
    expect(killed?.book).toBeGreaterThan(BOOK);
  });

  test('edge count equals the relations visible at book 5', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    const expectedEdges = visibleRelations(BOOK).length;
    await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-edges', String(expectedEdges));
    expect(expectedEdges).toBeLessThan(relations.length);
  });

  test('node count equals the characters who have appeared by book 5', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    await expect(page.getByTestId('graph-canvas')).toHaveAttribute(
      'data-nodes',
      String(visibleCharacters(BOOK).length),
    );
  });

  test('switching to finished adds the killed edge back', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    await selectBook(page, 24);
    await expect(page.getByTestId('graph-canvas')).toHaveAttribute(
      'data-edges',
      String(visibleRelations(24).length),
    );
    expect((await canvasCounts(page)).edges).toBeGreaterThan(visibleRelations(BOOK).length);
  });
});

test.describe('map at book 5', () => {
  test.beforeEach(async ({ page }) => {
    await presetState(page, { book: BOOK, lang: 'en' });
  });

  test('popups show no mention from a later book', async ({ page }) => {
    const withHiddenMentions = places.filter((place) => place.mentions.some((m) => m.book > BOOK));
    expect(withHiddenMentions.length).toBeGreaterThan(0);

    await page.goto('/#/en/map');
    await waitForMap(page, places.length);
    for (const place of withHiddenMentions) {
      await page.getByTestId(`map-marker-${place.id}`).dispatchEvent('click');
      const popup = page.locator('.leaflet-popup-content');
      await expect(popup, `${place.id} popup`).toHaveCount(1);
      await expect(popup.locator('h3'), `${place.id} popup title`).toHaveText(place.name.en);
      for (const mention of place.mentions.filter((m) => m.book <= BOOK)) {
        await expect(popup, `${place.id} lost: ${mention.text.en}`).toContainText(mention.text.en);
      }
      for (const mention of place.mentions.filter((m) => m.book > BOOK)) {
        await expect(popup, `${place.id} leaked: ${mention.text.en}`).not.toContainText(mention.text.en);
      }
    }
  });
});
