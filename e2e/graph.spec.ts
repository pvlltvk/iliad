import { test, expect, type Page } from '@playwright/test';
import {
  EXPECTED_CHARACTER_COUNT,
  characters,
  relationTypes,
  visibleRelations,
} from './data.ts';
import { canvasCounts, presetState, waitForGraph } from './support.ts';

type Point = { x: number; y: number };

function positionOf(positions: unknown, id: string): Point {
  if (Array.isArray(positions)) {
    const entry = positions.find((p: { id?: string }) => p.id === id);
    if (entry) return entry as Point;
  } else if (positions && typeof positions === 'object') {
    const entry = (positions as Record<string, Point>)[id];
    if (entry) return entry;
  }
  throw new Error(`data-node-positions has no position for ${id}`);
}

test.beforeEach(async ({ page }) => {
  await presetState(page, { book: 24, lang: 'en' });
});

test('renders one node per character at book 24', async ({ page }) => {
  await page.goto('/#/en/graph');
  await waitForGraph(page);
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-nodes', String(characters.length));
  expect(characters).toHaveLength(EXPECTED_CHARACTER_COUNT);
});

test('renders every relation as an edge at book 24', async ({ page }) => {
  await page.goto('/#/en/graph');
  await waitForGraph(page);
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute(
    'data-edges',
    String(visibleRelations(24).length),
  );
});

test('the canvas has a non-zero size', async ({ page }) => {
  await page.goto('/#/en/graph');
  await waitForGraph(page);
  const box = await page.getByTestId('graph-canvas').boundingBox();
  expect(box?.width).toBeGreaterThan(0);
  expect(box?.height).toBeGreaterThan(0);
});

test('every character has an accessible graph-node link', async ({ page }) => {
  await page.goto('/#/en/graph');
  await waitForGraph(page);
  for (const { id } of characters) {
    await expect(page.getByTestId(`graph-node-${id}`)).toBeAttached();
  }
});

test('unchecking an edge-type filter removes exactly that type from the edge count', async ({ page }) => {
  const types = relationTypes();
  expect(types.length).toBeGreaterThan(0);

  await page.goto('/#/en/graph');
  await waitForGraph(page);
  const total = visibleRelations(24).length;
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-edges', String(total));

  for (const type of types) {
    const filter = page.getByTestId(`edge-filter-${type}`);
    await filter.uncheck();
    await expect(page.getByTestId('graph-canvas')).toHaveAttribute(
      'data-edges',
      String(total - visibleRelations(24, type).length),
    );
    await filter.check();
    await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-edges', String(total));
  }
});

test('unchecking every filter leaves no edges and keeps the nodes', async ({ page }) => {
  const types = relationTypes();
  expect(types.length).toBeGreaterThan(0);

  await page.goto('/#/en/graph');
  await waitForGraph(page);
  for (const type of types) await page.getByTestId(`edge-filter-${type}`).uncheck();
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-edges', '0');
  expect((await canvasCounts(page)).nodes).toBe(characters.length);
});

test('clicking a node on the canvas focuses that character and offers their profile', async ({ page }) => {
  await page.goto('/#/en/graph');
  await waitForGraph(page);
  const canvas = page.getByTestId('graph-canvas');
  await expect(canvas).toHaveAttribute('data-node-positions', /\S/);
  const positions: unknown = JSON.parse((await canvas.getAttribute('data-node-positions')) ?? '{}');
  const { x, y } = positionOf(positions, 'achilles');

  await expect(page.getByTestId('graph-focus-panel')).toBeHidden();
  await canvas.click({ position: { x, y } });
  await expect(page).toHaveURL(/#\/en\/graph$/);
  await expect(page.getByTestId('graph-focus-panel')).toContainText('Achilles');
  await page.getByTestId('graph-focus-open-profile').click();
  await expect(page).toHaveURL(/#\/en\/characters\/achilles$/);
  await expect(page.getByTestId('profile-achilles')).toBeVisible();
});

test('the focus select drives the same panel and Escape clears it', async ({ page }) => {
  await page.goto('/#/en/graph');
  await waitForGraph(page);
  await page.getByTestId('graph-focus-select').selectOption('hector');
  await expect(page.getByTestId('graph-focus-panel')).toContainText('Hector');
  await expect(page.getByTestId('graph-focus-panel').getByRole('link', { name: 'Andromache' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('graph-focus-panel')).toBeHidden();
  await expect(page.getByTestId('graph-focus-select')).toHaveValue('');
});

async function expectFocusedAtCentre(page: Page, id: string): Promise<void> {
  const canvas = page.getByTestId('graph-canvas');
  const box = await canvas.boundingBox();
  const panelBox = await page.getByTestId('graph-focus-panel').boundingBox();
  expect(box).not.toBeNull();
  expect(panelBox).not.toBeNull();
  const centreX = ((panelBox?.x ?? 0) - (box?.x ?? 0) - 8) / 2;
  await expect
    .poll(async () => {
      const raw = JSON.parse((await canvas.getAttribute('data-node-positions')) ?? '{}') as Record<string, Point>;
      const at = raw[id];
      return at ? Math.hypot(at.x - centreX, at.y - (box?.height ?? 0) / 2) : Infinity;
    })
    .toBeLessThan(8);
}

test('focusing Hector lists his connections and glides him to the centre of the area left of the panel', async ({ page }) => {
  await page.goto('/#/en/graph');
  await waitForGraph(page);
  await page.getByTestId('graph-focus-select').selectOption('hector');
  const panel = page.getByTestId('graph-focus-panel');
  for (const name of ['Priam', 'Andromache', 'Achilles']) await expect(panel.getByRole('link', { name }).first()).toBeVisible();
  await expectFocusedAtCentre(page, 'hector');
  const hectorLinks = new Set(
    visibleRelations(24)
      .filter((rel) => rel.from === 'hector' || rel.to === 'hector')
      .map((rel) => (rel.from === 'hector' ? rel.to : rel.from)),
  );
  await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-nodes', String(hectorLinks.size + 1));
});

test('tapping a neighbour while focused re-centres on it', async ({ page }) => {
  await page.goto('/#/en/graph');
  await waitForGraph(page);
  await page.getByTestId('graph-focus-select').selectOption('hector');
  await expectFocusedAtCentre(page, 'hector');
  const canvas = page.getByTestId('graph-canvas');
  const positions = JSON.parse((await canvas.getAttribute('data-node-positions')) ?? '{}') as Record<string, Point>;
  const { x, y } = positionOf(positions, 'priam');
  await canvas.click({ position: { x, y } });
  await expect(page.getByTestId('graph-focus-select')).toHaveValue('priam');
  await expectFocusedAtCentre(page, 'priam');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('focus still works and ends at the centre, and Escape returns to the full ring', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-nodes', String(characters.length));
    await page.getByTestId('graph-focus-select').selectOption('hector');
    await expect(page.getByTestId('graph-focus-panel')).toContainText('Hector');
    await expectFocusedAtCentre(page, 'hector');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-nodes', String(characters.length));
  });
});

test.describe('narrow viewport', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('shows the ego network of Achilles with its panel, and the filters and select update it', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    const panel = page.getByTestId('graph-focus-panel');
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('Achilles');
    await expect(page.getByTestId('graph-focus-select')).toHaveValue('achilles');
    await expect(page.getByTestId('graph-focus-select').locator('option[value=""]')).toHaveCount(0);

    const incident = visibleRelations(24).filter((rel) => rel.from === 'achilles' || rel.to === 'achilles');
    await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-edges', String(incident.length));
    await expect(panel.getByRole('link', { name: 'Hector' }).first()).toBeVisible();

    await page.getByTestId('edge-filter-enemy').uncheck();
    await expect(panel.getByRole('heading', { name: 'Enemy' })).toHaveCount(0);
    await expect(page.getByTestId('graph-canvas')).toHaveAttribute(
      'data-edges',
      String(incident.filter((rel) => rel.type !== 'enemy').length),
    );
    await page.getByTestId('edge-filter-enemy').check();
    await expect(panel.getByRole('heading', { name: 'Enemy' })).toHaveCount(1);

    await page.getByTestId('graph-focus-select').selectOption('hector');
    await expect(panel).toContainText('Hector');
    await expect(page.getByTestId('graph-canvas')).toHaveAttribute(
      'data-edges',
      String(visibleRelations(24).filter((rel) => rel.from === 'hector' || rel.to === 'hector').length),
    );
  });

  test('tapping a neighbour on the canvas re-centres on it', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    const canvas = page.getByTestId('graph-canvas');
    await expect(canvas).toHaveAttribute('data-node-positions', /\S/);
    const positions: unknown = JSON.parse((await canvas.getAttribute('data-node-positions')) ?? '{}');
    const { x, y } = positionOf(positions, 'hector');
    await canvas.click({ position: { x: x + 4, y: y + 4 } });
    await expect(page.getByTestId('graph-focus-select')).toHaveValue('hector');
    await expect(page.getByTestId('graph-focus-panel')).toContainText('Hector');
  });

  test('growing the viewport past 640 px switches to the full ring', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(page.getByTestId('graph-canvas')).toHaveAttribute('data-nodes', String(characters.length));
    await expect(page.getByTestId('graph-focus-panel')).toBeHidden();
    await page.getByTestId('graph-focus-select').selectOption('hector');
    await expect(page.getByTestId('graph-focus-panel')).toContainText('Hector');
  });
});

test.describe('focus ring spacing', () => {
  const viewports = [
    { name: 'desktop', width: 1280, height: 800, share: 0.3 },
    { name: 'mobile', width: 390, height: 844, share: 0.25 },
  ];

  for (const viewport of viewports) {
    for (const id of ['hector', 'zeus']) {
      test(`${id} neighbours sit well away from the focused node on ${viewport.name}`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto('/#/en/graph');
        await waitForGraph(page);
        await page.getByTestId('graph-focus-select').selectOption(id);
        const canvas = page.getByTestId('graph-canvas');
        await expect(canvas).toHaveAttribute('data-focus', id);
        const box = await canvas.boundingBox();
        if (!box) throw new Error('graph canvas has no box');
        const panelWidth = viewport.width > 640 ? Math.min(256, 0.34 * box.width) + 20 : 0;
        const required = viewport.share * Math.min(box.width - panelWidth, box.height);
        const neighbours = new Set(visibleRelations(24).flatMap((edge) => (edge.from === id ? [edge.to] : edge.to === id ? [edge.from] : [])));
        expect(neighbours.size).toBeGreaterThan(5);

        await expect
          .poll(async () => {
            const positions = JSON.parse((await canvas.getAttribute('data-node-positions')) ?? '{}') as Record<string, Point>;
            const centre = positionOf(positions, id);
            return Math.min(...[...neighbours].map((other) => Math.hypot(positionOf(positions, other).x - centre.x, positionOf(positions, other).y - centre.y)));
          })
          .toBeGreaterThanOrEqual(required);
      });
    }
  }
});

test.describe('phone readability', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('rendered names are at least 12 px and medallions at least 36 px for a crowded focus', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    const canvas = page.getByTestId('graph-canvas');
    for (const id of ['achilles', 'hector']) {
      await page.getByTestId('graph-focus-select').selectOption(id);
      await expect(canvas).toHaveAttribute('data-focus', id);
      await expect.poll(async () => Number(await canvas.getAttribute('data-name-size'))).toBeGreaterThanOrEqual(12);
      await expect.poll(async () => Number(await canvas.getAttribute('data-medallion-size'))).toBeGreaterThanOrEqual(36);
    }
  });

  test('every neighbour label stays inside the canvas', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    await page.getByTestId('graph-focus-select').selectOption('hector');
    const canvas = page.getByTestId('graph-canvas');
    await expect(canvas).toHaveAttribute('data-focus', 'hector');
    const box = await canvas.boundingBox();
    const positions = JSON.parse((await canvas.getAttribute('data-node-positions')) ?? '{}') as Record<string, Point>;
    for (const { x, y } of Object.values(positions)) {
      expect(x).toBeGreaterThan(19);
      expect(x).toBeLessThan((box?.width ?? 0) - 19);
      expect(y).toBeGreaterThan(19);
      expect(y).toBeLessThan((box?.height ?? 0) - 19);
    }
  });

  test('the panel cue names the focused character and scrolls to the panel', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    const cue = page.getByTestId('graph-panel-cue');
    await expect(cue).toBeVisible();
    await expect(cue).toContainText('Connections of Achilles');
    await page.getByTestId('graph-focus-select').selectOption('hector');
    await expect(cue).toContainText('Connections of Hector');
    const panel = page.getByTestId('graph-focus-panel');
    expect((await panel.boundingBox())?.y ?? 0).toBeGreaterThan(740);
    await cue.click();
    await expect.poll(async () => (await panel.boundingBox())?.y ?? Infinity).toBeLessThan(400);
  });

  test('edge-filter checkboxes are at least 24 px square', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    for (const type of relationTypes()) {
      const box = await page.getByTestId(`edge-filter-${type}`).boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(24);
      expect(box?.height).toBeGreaterThanOrEqual(24);
    }
  });
});

test.describe('phone landscape', () => {
  test.use({ viewport: { width: 844, height: 390 } });

  test('the canvas fits the viewport height and the whole focus ring is inside it', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    const canvas = page.getByTestId('graph-canvas');
    for (const id of ['achilles', 'hector']) {
      await page.getByTestId('graph-focus-select').selectOption(id);
      await expect(canvas).toHaveAttribute('data-focus', id);
      const box = await canvas.boundingBox();
      expect(box?.height ?? Infinity).toBeLessThanOrEqual(390);
      const incident = new Set(visibleRelations(24).flatMap((rel) => (rel.from === id ? [rel.to] : rel.to === id ? [rel.from] : [])));
      await expect(canvas).toHaveAttribute('data-nodes', String(incident.size + 1));
      await expect.poll(async () => Number(await canvas.getAttribute('data-name-size'))).toBeGreaterThanOrEqual(12);
      await expect.poll(async () => Number(await canvas.getAttribute('data-medallion-size'))).toBeGreaterThanOrEqual(36);
      const positions = JSON.parse((await canvas.getAttribute('data-node-positions')) ?? '{}') as Record<string, Point>;
      for (const { x, y } of Object.values(positions)) {
        expect(x).toBeGreaterThan(19);
        expect(x).toBeLessThan((box?.width ?? 0) - 19);
        expect(y).toBeGreaterThan(19);
        expect(y).toBeLessThan((box?.height ?? 0) - 19);
      }
    }
  });

  test('the panel sits below the canvas with the cue', async ({ page }) => {
    await page.goto('/#/en/graph');
    await waitForGraph(page);
    const canvasBox = await page.getByTestId('graph-canvas').boundingBox();
    const panelBox = await page.getByTestId('graph-focus-panel').boundingBox();
    expect(panelBox?.y ?? 0).toBeGreaterThanOrEqual((canvasBox?.y ?? 0) + (canvasBox?.height ?? 0));
    await expect(page.getByTestId('graph-panel-cue')).toBeVisible();
  });
});

test.describe('phone label placement', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('Russian neighbour labels sit beside their own medallion and inside the canvas', async ({ page }) => {
    await page.goto('/#/ru/graph');
    await waitForGraph(page);
    const canvas = page.getByTestId('graph-canvas');
    await expect(canvas).toHaveAttribute('data-focus', 'achilles');
    await expect.poll(async () => Object.keys(JSON.parse((await canvas.getAttribute('data-label-boxes')) ?? '{}')).length).toBeGreaterThan(10);
    await page.waitForTimeout(1500);
    const box = await canvas.boundingBox();
    const positions = JSON.parse((await canvas.getAttribute('data-node-positions')) ?? '{}') as Record<string, Point>;
    const labels = JSON.parse((await canvas.getAttribute('data-label-boxes')) ?? '{}') as Record<string, { x0: number; y0: number; x1: number; y1: number; size: number }>;
    expect(Object.keys(labels)).toContain('ajax');
    for (const [id, label] of Object.entries(labels)) {
      const { x, y } = positionOf(positions, id);
      const half = label.size / 2;
      const gapX = Math.max(label.x0 - (x + half), x - half - label.x1, 0);
      const gapY = Math.max(label.y0 - (y + half), y - half - label.y1, 0);
      expect(Math.hypot(gapX, gapY), `${id} label is next to its medallion`).toBeLessThanOrEqual(12);
      expect(label.x0, id).toBeGreaterThanOrEqual(0);
      expect(label.x1, id).toBeLessThanOrEqual(box?.width ?? 0);
      expect(label.y0, id).toBeGreaterThanOrEqual(0);
      expect(label.y1, id).toBeLessThanOrEqual(box?.height ?? 0);
    }
  });
});
