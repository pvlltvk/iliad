import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import { characters, places } from './data.ts';
import { mainRoutes, presetState } from './support.ts';

const routes = mainRoutes(characters[0]?.id ?? 'achilles', characters.length, places.length);

const viewports = [
  { name: 'phone', width: 375, height: 800 },
  { name: 'desktop', width: 1440, height: 900 },
];

for (const viewport of viewports) {
  test.describe(`layout at ${viewport.width}px`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    for (const route of routes) {
      test(`${route.name} has no horizontal overflow`, async ({ page }) => {
        await presetState(page, { book: 24, lang: 'en' });
        await page.goto(`/${route.hash}`);
        await route.ready(page);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow).toBeLessThanOrEqual(1);
      });
    }
  });
}

const a11yCases = [
  { book: 24, lang: 'en' as const, label: 'book 24 in English', patroclus: '#/en/characters/patroclus' },
  { book: 5, lang: 'en' as const, label: 'book 5 in English', patroclus: '#/en/characters/patroclus' },
  { book: 5, lang: 'ru' as const, label: 'book 5 in Russian', patroclus: '#/ru/characters/patroclus' },
  { book: 1, lang: 'ru' as const, label: 'book 1 in Russian', patroclus: '#/ru/characters/patroclus' },
  { book: 24, lang: 'ru' as const, label: 'book 24 in Russian', patroclus: '#/ru/characters/patroclus' },
];

for (const { book, lang, label, patroclus } of a11yCases) {
  test.describe(`accessibility at ${label}`, () => {
    const cases = [
      ...routes.map((route) => ({ ...route, hash: route.hash.replace('#/en/', `#/${lang}/`) })),
      { name: 'patroclus profile', hash: patroclus, ready: (page: Page) => expect(page.getByTestId('profile-patroclus')).toBeVisible() },
    ];
    for (const route of cases) {
      test(`${route.name} has no serious or critical axe violations`, async ({ page }) => {
        await presetState(page, { book, lang });
        await page.goto(`/${route.hash}`);
        await route.ready(page);
        const { violations } = await new AxeBuilder({ page }).analyze();
        const blocking = violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(' ')) }));
        expect(blocking).toEqual([]);
      });
    }
  });
}
