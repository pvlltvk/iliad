import { test, expect, type Page } from '@playwright/test';
import { characters } from './data.ts';
import { presetState } from './support.ts';

const profileHash = `#/en/characters/${characters[0]?.id ?? 'achilles'}`;

async function smallText(page: Page, selector: string): Promise<string[]> {
  return page.evaluate((root) => {
    const small: string[] = [];
    for (const scope of document.querySelectorAll(root)) {
      const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement;
        if (!parent || !node.textContent?.trim()) continue;
        if (parseFloat(getComputedStyle(parent).fontSize) < 12) small.push(`${parent.tagName}: ${node.textContent.trim()}`);
      }
    }
    return small;
  }, selector);
}

test.describe('phone chrome at 360x740', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  for (const lang of ['en', 'ru', 'el'] as const) {
    test(`header is compact and its controls are touch sized in ${lang}`, async ({ page }) => {
      await presetState(page, { book: 24, lang });
      await page.goto(`/#/${lang}/characters`);
      await expect(page.getByTestId('nav-characters')).toBeVisible();
      const header = await page.locator('.site-header').boundingBox();
      expect(header?.height).toBeLessThanOrEqual(100);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);

      const controls = ['nav-characters', 'nav-books', 'nav-graph', 'nav-map', 'nav-about', 'book-select', 'lang-en', 'lang-ru', 'lang-el'];
      for (const id of controls) {
        const box = await page.getByTestId(id).boundingBox();
        expect(box, id).not.toBeNull();
        expect(Math.max(box?.width ?? 0, box?.height ?? 0), id).toBeGreaterThanOrEqual(44);
      }
    });
  }

  test('no text below 12px in the header, the profile caption or the footer', async ({ page }) => {
    await presetState(page, { book: 24, lang: 'en' });
    await page.goto(`/${profileHash}`);
    await expect(page.locator('.profile__figure figcaption')).toBeVisible();
    expect(await smallText(page, '.site-header, .profile__figure figcaption, .site-footer')).toEqual([]);
  });

  test('footer and back links are at least 24px tall', async ({ page }) => {
    await presetState(page, { book: 24, lang: 'en' });
    await page.goto(`/${profileHash}`);
    await expect(page.locator('.profile__figure figcaption')).toBeVisible();
    for (const selector of ['.site-footer a', '.profile__back a', '.profile__figure figcaption a']) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box?.height, selector).toBeGreaterThanOrEqual(24);
    }
  });

  test('the first-visit finished button is at least 44px tall', async ({ page }) => {
    await page.goto('/#/en');
    const box = await page.getByTestId('book-option-finished').boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
  });

  test('the nav underline follows the current page', async ({ page }) => {
    await presetState(page, { book: 24, lang: 'en' });
    await page.goto('/#/en/books');
    await expect(page.getByTestId('nav-books')).toHaveAttribute('aria-current', 'page');
    const link = await page.getByTestId('nav-books').boundingBox();
    const ink = await page.locator('.site-nav__ink').boundingBox();
    expect(Math.abs((ink?.x ?? 0) - (link?.x ?? 99))).toBeLessThanOrEqual(2);
    expect(Math.abs((ink?.y ?? 0) + 2 - ((link?.y ?? 0) + (link?.height ?? 0)))).toBeLessThanOrEqual(2);
  });
});

test.describe('phone landscape at 844x390', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('the header scrolls away instead of sticking', async ({ page }) => {
    await presetState(page, { book: 24, lang: 'en' });
    await page.goto('/#/en/characters');
    await expect(page.locator('[data-testid^="char-card-"]').first()).toBeVisible();
    await expect(page.locator('.site-header')).toHaveCSS('position', 'static');
    await page.evaluate(() => window.scrollTo(0, 400));
    const box = await page.locator('.site-header').boundingBox();
    expect(box?.y).toBeLessThan(0);
  });

  test('the first-visit dialog fits without inner scrolling', async ({ page }) => {
    await page.goto('/#/en');
    await expect(page.getByTestId('book-modal')).toBeVisible();
    const overflow = await page.getByTestId('book-modal').evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('phone book selector at 360x740', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  const labels = {
    en: (n: number) => `Book ${n}`,
    ru: (n: number) => `Песнь ${n}`,
    el: (n: number) => `Ραψωδία ${n}`,
  };

  for (const lang of ['en', 'ru', 'el'] as const) {
    test(`the book control shows its Book N label and follows the selection in ${lang}`, async ({ page }) => {
      await presetState(page, { book: 24, lang });
      await page.goto(`/#/${lang}/characters`);
      await expect(page.getByTestId('book-current')).toBeVisible();
      await expect(page.getByTestId('book-current')).toHaveText(labels[lang](24));
      await expect(page.getByTestId('book-chip')).toBeVisible();
      await page.getByTestId('book-select').selectOption('5');
      await expect(page.getByTestId('book-current')).toHaveText(labels[lang](5));
      const header = await page.locator('.site-header').boundingBox();
      expect(header?.height).toBeLessThanOrEqual(100);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
});

test.describe('phone nav at 320x640', () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });

  for (const lang of ['en', 'ru', 'el'] as const) {
    test(`every nav link fits inside the header in ${lang}`, async ({ page }) => {
      await presetState(page, { book: 24, lang });
      await page.goto(`/#/${lang}/characters`);
      await expect(page.getByTestId('nav-about')).toBeVisible();
      const header = await page.locator('.site-header').boundingBox();
      for (const id of ['nav-characters', 'nav-books', 'nav-graph', 'nav-map', 'nav-about']) {
        const box = await page.getByTestId(id).boundingBox();
        expect(box?.x, id).toBeGreaterThanOrEqual(0);
        expect((box?.x ?? 0) + (box?.width ?? 0), id).toBeLessThanOrEqual((header?.x ?? 0) + (header?.width ?? 0));
      }
    });
  }
});
