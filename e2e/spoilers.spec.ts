import { test, expect } from '@playwright/test';
import {
  character,
  characters,
  hiddenTexts,
  places,
  relations,
  visibleCharacters,
  visibleLinks,
  visibleMentions,
  visibleRelations,
} from './data.ts';
import {
  canvasCounts,
  openPlacePopup,
  popupCharacterLinks,
  presetState,
  renderedEdges,
  renderedNodeIds,
  selectBook,
  waitForGraph,
  waitForMap,
} from './support.ts';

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

  test('renders exactly the visible relations by id, endpoints and type, without Hector killing Patroclus', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    const expected = visibleRelations(BOOK)
      .map(({ id, from, to, type }) => ({ id, from, to, type }))
      .sort((a, b) => a.id.localeCompare(b.id));
    await expect.poll(() => renderedEdges(page)).toEqual(expected);

    const rendered = await renderedEdges(page);
    expect(
      rendered.find((edge) => edge.type === 'killed' && edge.from === 'hector' && edge.to === 'patroclus'),
    ).toBeUndefined();
  });

  test('switching to finished renders the Hector to Patroclus killed edge with its endpoints and type', async ({ page }) => {
    const killed = relations.find(
      (rel) => rel.type === 'killed' && rel.from === 'hector' && rel.to === 'patroclus',
    )!;
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    await selectBook(page, 24);
    const expected = visibleRelations(24)
      .map(({ id, from, to, type }) => ({ id, from, to, type }))
      .sort((a, b) => a.id.localeCompare(b.id));
    await expect.poll(() => renderedEdges(page)).toEqual(expected);
    expect(await renderedEdges(page)).toContainEqual({
      id: killed.id,
      from: 'hector',
      to: 'patroclus',
      type: 'killed',
    });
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

test.describe('map at book 5, links and placeholders', () => {
  test.beforeEach(async ({ page }) => {
    await presetState(page, { book: BOOK, lang: 'en' });
  });

  const troy = places.find((place) => place.id === 'troy')!;
  const achillesLink = troy.characters.find((link) => link.id === 'achilles')!;
  const lateMention = troy.mentions.find((mention) => mention.book === 22)!;

  test('the data has an Achilles link and a mention in Book 22 on Troy', () => {
    expect(achillesLink.book).toBe(22);
    expect(lateMention.text.en).not.toBe('');
  });

  test('the Troy popup lists exactly the linked characters visible at book 5 and no Book 22 mention', async ({ page }) => {
    await page.goto('/#/en/map');
    await waitForMap(page, places.length);
    const popup = await openPlacePopup(page, 'troy');

    const expectedLinks = visibleLinks(troy, BOOK).map((link) => ({
      name: character(link.id).name.en,
      href: `#/en/characters/${link.id}`,
    }));
    expect(expectedLinks.map((link) => link.href)).not.toContain('#/en/characters/achilles');
    expect(await popupCharacterLinks(popup)).toEqual(expectedLinks);
    await expect(popup).not.toContainText(lateMention.text.en);
    await expect(popup.locator('a[href$="/characters/achilles"]')).toHaveCount(0);
  });

  test('switching to finished shows the Achilles link and the Book 22 mention in Troy', async ({ page }) => {
    await page.goto('/#/en/map');
    await waitForMap(page, places.length);
    await selectBook(page, 24);
    await waitForMap(page, places.length);
    const popup = await openPlacePopup(page, 'troy');

    const expectedLinks = visibleLinks(troy, 24).map((link) => ({
      name: character(link.id).name.en,
      href: `#/en/characters/${link.id}`,
    }));
    expect(expectedLinks.map((link) => link.href)).toContain('#/en/characters/achilles');
    await expect.poll(() => popupCharacterLinks(popup)).toEqual(expectedLinks);
    await expect(popup).toContainText(lateMention.text.en);
  });

  test('a popup with hidden mentions shows a reveal placeholder for each hidden mention book', async ({ page }) => {
    await page.goto('/#/en/map');
    await waitForMap(page, places.length);
    const popup = await openPlacePopup(page, 'troy');
    const placeholders = popup.getByTestId('spoiler-placeholder');
    await expect(placeholders.first()).toBeVisible();
    for (const mention of troy.mentions.filter((m) => m.book > BOOK)) {
      await expect(placeholders.filter({ hasText: new RegExp(`\\b${mention.book}\\b`) })).not.toHaveCount(0);
    }
    await expect(popup.locator('.place-popup__mentions li')).toHaveCount(visibleMentions(troy, BOOK).length);
  });

  test('every place with hidden mentions shows a placeholder naming each hidden book', async ({ page }) => {
    await page.goto('/#/en/map');
    await waitForMap(page, places.length);
    for (const place of places.filter((p) => p.mentions.some((m) => m.book > BOOK))) {
      const popup = await openPlacePopup(page, place.id);
      for (const mention of place.mentions.filter((m) => m.book > BOOK)) {
        await expect(
          popup.getByTestId('spoiler-placeholder').filter({ hasText: new RegExp(`\\b${mention.book}\\b`) }),
          `${place.id} placeholder for book ${mention.book}`,
        ).not.toHaveCount(0);
      }
    }
  });

  test('a place is dimmed exactly when it has no visible mention, even with a visible character link', async ({ page }) => {
    const opous = places.find((place) => place.id === 'opous')!;
    expect(visibleMentions(opous, BOOK)).toEqual([]);
    expect(visibleLinks(opous, BOOK).length).toBeGreaterThan(0);

    await page.goto('/#/en/map');
    await waitForMap(page, places.length);
    for (const place of places) {
      const marker = page.getByTestId(`map-marker-${place.id}`);
      if (visibleMentions(place, BOOK).length === 0) {
        await expect(marker, `${place.id} should be dimmed`).toHaveClass(/place-marker--dimmed/);
      } else {
        await expect(marker, `${place.id} should not be dimmed`).not.toHaveClass(/place-marker--dimmed/);
      }
    }
  });
});

test.describe('credits at book 5', () => {
  const priam = character('priam');

  test.beforeEach(() => {
    expect(priam.image.book).toBeGreaterThan(BOOK);
  });

  test("Priam's Book 24 artwork title and source link are not shown", async ({ page }) => {
    await presetState(page, { book: BOOK, lang: 'en' });
    await page.goto('/#/en/about');
    const entry = page.getByTestId('credits-image-priam');
    await expect(entry).toBeVisible();
    await expect(page.locator('main, body').first()).not.toContainText(priam.image.title.en);
    await expect(entry).not.toContainText(priam.image.title.en);
    await expect(entry.locator(`a[href="${priam.image.sourceUrl}"]`)).toHaveCount(0);
    await expect(page.locator(`a[href="${priam.image.sourceUrl}"]`)).toHaveCount(0);
  });

  test('after switching to finished the title and the source link appear', async ({ page }) => {
    await presetState(page, { book: BOOK, lang: 'en' });
    await page.goto('/#/en/about');
    await expect(page.getByTestId('credits-image-priam')).toBeVisible();
    await selectBook(page, 24);
    await expect(page.getByTestId('credits-image-priam')).toContainText(priam.image.title.en);
    await expect(page.locator(`a[href="${priam.image.sourceUrl}"]`)).not.toHaveCount(0);
  });
});

test.describe('characters not yet met at book 1', () => {
  const unmet = characters.filter((c) => c.firstBook > 1);
  const andromache = character('andromache');

  test.beforeEach(async ({ page }) => {
    await presetState(page, { book: 1, lang: 'en' });
  });

  test('the data has unmet characters on the Trojan side', () => {
    expect(andromache.firstBook).toBe(6);
    expect(andromache.side).toBe('trojan');
  });

  test('the grid shows "Appears in Book 6" for Andromache outside the Trojans group', async ({ page }) => {
    await page.goto('/#/en/characters');
    const card = page.getByTestId('char-card-andromache');
    await expect(card).toBeVisible();
    await expect(card.getByTestId('spoiler-placeholder')).toContainText('Book 6');
    await expect(card.locator('xpath=ancestor::li[1]')).not.toHaveClass(/trojan/);

    const group = card.locator('xpath=ancestor::section[1]');
    await expect(group).not.toHaveClass(/trojan/);
    await expect(group.getByRole('heading', { level: 2 })).not.toHaveText(/Trojan/i);
    await expect(page.locator('section.char-group--trojan').getByTestId('char-card-andromache')).toHaveCount(0);
  });

  test('every unmet character is outside every faction group and styling', async ({ page }) => {
    await page.goto('/#/en/characters');
    for (const c of unmet) {
      const card = page.getByTestId(`char-card-${c.id}`);
      await expect(card.getByTestId('spoiler-placeholder'), c.id).toContainText(`Book ${c.firstBook}`);
      await expect(card.locator('xpath=ancestor::li[1]'), c.id).not.toHaveClass(/achaean|trojan|god/);
      await expect(card.locator('xpath=ancestor::section[1]'), c.id).not.toHaveClass(/achaean|trojan|god/);
    }
  });

  test('the graph canvas has no node for Andromache and her list entry has no side styling', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    const expectedIds = visibleCharacters(1).map((c) => c.id).sort();
    await expect.poll(() => renderedNodeIds(page)).toEqual(expectedIds);
    expect(await renderedNodeIds(page)).not.toContain('andromache');

    const entry = page.getByTestId('graph-node-andromache');
    await expect(entry).toBeAttached();
    await expect(entry).not.toHaveClass(/achaean|trojan|god/);
    await expect(entry.locator('xpath=ancestor::li[1]')).toContainText('Book 6');
  });

  test('the unmet profile shows only the name card without side styling', async ({ page }) => {
    await page.goto('/#/en/characters/andromache');
    const profile = page.getByTestId('profile-andromache');
    await expect(profile).toBeVisible();
    await expect(profile).toContainText('Book 6');
    await expect(profile).not.toHaveClass(/trojan/);
    await expect(profile).not.toContainText(andromache.role[0]!.text.en);
  });
});
