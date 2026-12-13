import { test, expect } from '@playwright/test';
import { character, meta } from './data.ts';
import { presetState } from './support.ts';

const CYRILLIC = /\p{Script=Cyrillic}/u;
const GREEK = /\p{Script=Greek}/u;

test.describe('language switch on a profile', () => {
  test.beforeEach(async ({ page }) => {
    await presetState(page, { book: 24, lang: 'en' });
  });

  test('EN to RU to EL changes navigation and content text', async ({ page }) => {
    const achilles = character('achilles');
    const profile = page.getByTestId('profile-achilles');
    const nav = page.getByRole('navigation').first();

    await page.goto('/#/en/characters/achilles');
    await expect(profile).toContainText(achilles.role[0]!.text.en);
    const navEn = await nav.innerText();
    expect(navEn).not.toMatch(CYRILLIC);

    await page.getByTestId('lang-ru').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(profile).toContainText(achilles.role[0]!.text.ru);
    await expect(profile).toContainText(CYRILLIC);
    await expect(nav).toContainText(CYRILLIC);
    expect(await nav.innerText()).not.toBe(navEn);
    const navRu = await nav.innerText();

    await page.getByTestId('lang-el').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'el');
    await expect(profile).toContainText(achilles.role[0]!.text.el);
    await expect(nav).toContainText(GREEK);
    expect(await nav.innerText()).not.toBe(navRu);
    expect(await nav.innerText()).not.toMatch(CYRILLIC);
  });

  test('the switch updates the URL language segment', async ({ page }) => {
    await page.goto('/#/en/characters/achilles');
    await page.getByTestId('lang-ru').click();
    await expect(page).toHaveURL(/#\/ru\/characters\/achilles$/);
    await page.getByTestId('lang-el').click();
    await expect(page).toHaveURL(/#\/el\/characters\/achilles$/);
  });

  test('the RU profile shows the Gnedich name from the data', async ({ page }) => {
    const achilles = character('achilles');
    await page.goto('/#/ru/characters/achilles');
    await expect(page.getByTestId('profile-achilles')).toContainText(achilles.name.ru);
  });

  test('the RU profile heading is the approved Gnedich spelling Ахиллес', async ({ page }) => {
    expect(character('achilles').name.ru).toBe('Ахиллес');
    await page.goto('/#/ru/characters/achilles');
    const profile = page.getByTestId('profile-achilles');
    await expect(profile).toBeVisible();
    await expect(profile.getByRole('heading', { level: 1 })).toContainText('Ахиллес');
  });

  for (const lang of ['en', 'ru', 'el'] as const) {
    test(`the Ancient Greek name is visible in ${lang}`, async ({ page }) => {
      const achilles = character('achilles');
      await page.goto(`/#/${lang}/characters/achilles`);
      const grcName = page.getByTestId('profile-achilles').getByTestId('name-grc').first();
      await expect(grcName).toBeVisible();
      await expect(grcName).toContainText(achilles.name.grc);
    });
  }

  test('the unreviewed badge follows meta.reviewed.el and never shows in en or ru', async ({ page }) => {
    await page.goto('/#/en/characters/achilles');
    await expect(page.getByTestId('profile-achilles')).toBeVisible();
    await expect(page.getByTestId('el-unreviewed-badge')).toHaveCount(0);

    await page.getByTestId('lang-ru').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.getByTestId('el-unreviewed-badge')).toHaveCount(0);

    await page.getByTestId('lang-el').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'el');
    if (meta.reviewed.el) {
      await expect(page.getByTestId('el-unreviewed-badge')).toHaveCount(0);
    } else {
      await expect(page.getByTestId('el-unreviewed-badge').first()).toBeVisible();
    }
  });

  test('the language choice persists across a reload', async ({ page }) => {
    await page.goto('/#/en/characters');
    await page.getByTestId('lang-ru').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  });
});
