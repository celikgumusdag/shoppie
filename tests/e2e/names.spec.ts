import type { Page } from '@playwright/test';
import { addItem, card, expect, swipe, test } from './fixtures';

const names = (page: Page) => page.locator('#names button');

async function useLanguage(page: Page, language: string): Promise<void> {
  await page.locator('#langToggle').click();
  await page.locator(`[data-lang=${language}]`).click();
}

test('suggests names while typing, and pictures for the one that is tapped', async ({ app }) => {
  await useLanguage(app, 'tr');
  await app.locator('#add').click();
  await expect(app.locator('#names')).toBeHidden();
  await app.locator('#entry').pressSequentially('pe');
  await expect(names(app).nth(0)).toHaveText('Peynir');
  await expect(names(app).nth(1)).toHaveText('Peçete');
  await names(app).nth(1).click();
  await expect(app.locator('#entry')).toHaveValue('Peçete');
  await expect(app.locator('#names')).toBeHidden();
  await app.locator('#picks button').first().click();
  await expect(card(app, 'Peçete').locator('img')).toHaveAttribute('src', /^data:image\/jpeg/);
});

test('keeps the dialog as high as it was, with the picture button in reach', async ({ app }) => {
  await app.setViewportSize({ width: 320, height: 568 });
  await useLanguage(app, 'tr');
  await app.locator('#add').click();
  const editor = app.locator('#editor');
  await editor.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );
  const before = await editor.boundingBox();
  for (const typed of ['pe', 'bul', 'çamaşır', 'zzz', '']) {
    await app.locator('#entry').fill(typed);
    expect(await editor.boundingBox()).toEqual(before);
    // Only whole suggestions, all on one line next to the picture button.
    const row = await app.locator('#extras').boundingBox();
    const photo = await app.locator('#extras .file').boundingBox();
    expect(photo?.width).toBeGreaterThanOrEqual(52);
    for (const chip of await app.locator('#names .chip').all()) {
      const box = await chip.boundingBox();
      expect(box?.y).toBe(row?.y);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(photo?.x ?? 0);
    }
  }
});

test('puts names used before first and tells what is on the list already', async ({ app }) => {
  await addItem(app, 'Breakfast rolls');
  await app.locator('#add').click();
  await app.locator('#entry').fill('br');
  await expect(app.locator('#names .there')).toHaveText('Breakfast rolls: on the list');
  await app.locator('#cancel').click();

  await swipe(app, 'Breakfast rolls', -200);
  await app.getByRole('button', { name: 'Delete item' }).click();
  await expect(app.locator('#empty')).toBeVisible();
  await app.reload();
  await app.locator('#add').click();
  await app.locator('#entry').fill('br');
  await expect(names(app).first()).toHaveText('Breakfast rolls');
});

test('leaves the name alone when an item is changed', async ({ app }) => {
  await addItem(app, 'soup');
  await card(app, 'soup').press('Enter');
  await app.locator('#entry').fill('bre');
  await expect(app.locator('#names')).toBeHidden();
});

test('suggests Japanese names while they are still being composed', async ({ app }) => {
  await useLanguage(app, 'ja');
  await app.locator('#add').click();
  await app.locator('#entry').click();
  const keyboard = await app.context().newCDPSession(app);
  await keyboard.send('Input.imeSetComposition', {
    text: 'ぎゅう',
    selectionStart: 3,
    selectionEnd: 3,
  });
  await names(app).filter({ hasText: '牛乳' }).click();
  await expect(app.locator('#entry')).toHaveValue('牛乳');
  await app.locator('#picks button').first().click();
  await expect(card(app, '牛乳')).toBeVisible();
});

test('suggests names without a connection', async ({ app, context }) => {
  await context.setOffline(true);
  await app.locator('#add').click();
  await app.locator('#entry').fill('mil');
  await names(app).first().click();
  await expect(app.locator('#entry')).toHaveValue('Milk');
  await app.getByRole('button', { name: 'Save without picture' }).click();
  await expect(card(app, 'Milk')).toBeVisible();
});
