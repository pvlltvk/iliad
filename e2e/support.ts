import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import type { Lang } from '../src/data/types.ts';

interface PresetState {
  book?: number;
  lang?: Lang;
}

export async function presetState(page: Page, state: PresetState): Promise<void> {
  await page.addInitScript((preset) => {
    if (sessionStorage.getItem('e2e.seeded')) return;
    sessionStorage.setItem('e2e.seeded', '1');
    if (preset.book !== undefined) localStorage.setItem('iliad.book', String(preset.book));
    if (preset.lang !== undefined) localStorage.setItem('iliad.lang', preset.lang);
  }, state);
}

export async function selectBook(page: Page, book: number): Promise<void> {
  await page.getByTestId('book-select').selectOption(String(book));
  await expect(page.getByTestId('book-select')).toHaveValue(String(book));
}

export async function storedBook(page: Page): Promise<string | null> {
  return page.evaluate(() => localStorage.getItem('iliad.book'));
}

export async function waitForGraph(page: Page): Promise<void> {
  await expect(page.getByTestId('graph-canvas')).toBeVisible();
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-nodes', /^\d+$/);
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-edges', /^\d+$/);
}

export async function canvasCounts(page: Page): Promise<{ nodes: number; edges: number }> {
  const canvas = page.getByTestId('graph-canvas');
  return {
    nodes: Number(await canvas.getAttribute('data-nodes')),
    edges: Number(await canvas.getAttribute('data-edges')),
  };
}

export async function waitForMap(page: Page, expectedMarkers: number): Promise<void> {
  await expect(page.getByTestId('map')).toBeVisible();
  await expect(page.locator('[data-testid^="map-marker-"]')).toHaveCount(expectedMarkers);
}

export interface MainRoute {
  name: string;
  hash: string;
  ready: (page: Page) => Promise<void>;
}

export function mainRoutes(firstCharacterId: string, characterCount: number, placeCount: number): MainRoute[] {
  return [
    {
      name: 'characters',
      hash: '#/en/characters',
      ready: (page) =>
        expect(page.locator('[data-testid^="char-card-"]')).toHaveCount(characterCount),
    },
    {
      name: 'profile',
      hash: `#/en/characters/${firstCharacterId}`,
      ready: (page) => expect(page.getByTestId(`profile-${firstCharacterId}`)).toBeVisible(),
    },
    { name: 'books', hash: '#/en/books', ready: (page) => expect(page.getByTestId('books')).toBeVisible() },
    { name: 'graph', hash: '#/en/graph', ready: waitForGraph },
    { name: 'map', hash: '#/en/map', ready: (page) => waitForMap(page, placeCount) },
    {
      name: 'about',
      hash: '#/en/about',
      ready: (page) => expect(page.locator('[data-testid^="credits-source-"]').first()).toBeVisible(),
    },
  ];
}

export interface RenderedEdge {
  id: string;
  from: string;
  to: string;
  type: string;
}

/** Reads `data-edge-list` on `graph-canvas`: a JSON array of `{ id, from, to, type }` for every visible edge. */
export async function renderedEdges(page: Page): Promise<RenderedEdge[]> {
  const raw = await page.getByTestId('graph-canvas').getAttribute('data-edge-list');
  if (raw === null) return [];
  return (JSON.parse(raw) as RenderedEdge[]).sort((a, b) => a.id.localeCompare(b.id));
}

export async function renderedNodeIds(page: Page): Promise<string[]> {
  const raw = await page.getByTestId('graph-canvas').getAttribute('data-node-positions');
  return raw === null ? [] : Object.keys(JSON.parse(raw) as Record<string, unknown>).sort();
}

export async function openPlacePopup(page: Page, placeId: string): Promise<Locator> {
  await page.getByTestId(`map-marker-${placeId}`).dispatchEvent('click');
  const popup = page.locator('.leaflet-popup-content');
  await expect(popup, `${placeId} popup`).toHaveCount(1);
  return popup;
}

export async function popupCharacterLinks(popup: Locator): Promise<{ name: string; href: string | null }[]> {
  return popup.locator('.place-popup__characters a').evaluateAll((anchors) =>
    anchors.map((a) => ({ name: (a.textContent ?? '').trim(), href: a.getAttribute('href') })),
  );
}
