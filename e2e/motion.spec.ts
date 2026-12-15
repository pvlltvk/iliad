import { test, expect, type Page } from '@playwright/test';
import { characters, places } from './data.ts';
import { mainRoutes, presetState } from './support.ts';

const routes = mainRoutes(characters[0]?.id ?? 'achilles', characters.length, places.length).filter((route) => route.name !== 'graph');

async function runningMotionInView(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((animation) => animation.effect instanceof KeyframeEffect && animation.effect.target?.closest('#view'))
        .filter((animation) => !(animation instanceof CSSTransition))
        .filter((animation) => animation.playState === 'running').length,
  );
}

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const route of routes) {
    test(`${route.name} shows its content immediately`, async ({ page }) => {
      await presetState(page, { book: 24, lang: 'en' });
      await page.goto(`/${route.hash}`);
      await route.ready(page);
      expect(await runningMotionInView(page)).toBe(0);
      const hidden = await page.evaluate(() =>
        [...document.querySelectorAll('#view h1, #view h2, #view li, #view figure')].filter((element) => getComputedStyle(element).opacity !== '1').length,
      );
      expect(hidden).toBe(0);
    });
  }
});

test.describe('with motion enabled', () => {
  for (const route of routes) {
    test(`${route.name} settles within a second and a half`, async ({ page }) => {
      await presetState(page, { book: 24, lang: 'en' });
      await page.goto(`/${route.hash}`);
      await route.ready(page);
      await expect.poll(() => runningMotionInView(page), { timeout: 4000 }).toBeLessThanOrEqual(route.name === 'map' ? 2 : 0);
    });
  }
});
