import type { Page } from '@playwright/test';
import { addItem, expect, HOSTED, test } from './fixtures';

/** What Chrome on Android does once it finds that a site can be added. */
const announce = (page: Page, outcome: 'accepted' | 'dismissed') =>
  page.evaluate((answer) => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, {
      prompt: async () => {
        document.documentElement.dataset.asked = answer;
        return { outcome: answer };
      },
    });
    dispatchEvent(event);
  }, outcome);

test('suggests the home screen on Android after the third item', async ({ phone }) => {
  const page = await phone(HOSTED, { android: true });
  const strip = page.locator('#install');
  await announce(page, 'accepted');
  await addItem(page, 'bread');
  await addItem(page, 'milk');
  await expect(strip).toBeHidden();
  await addItem(page, 'soap');
  await expect(strip).toBeVisible();

  await strip.getByRole('button', { name: 'Add' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-asked', 'accepted');
  await expect(strip).toBeHidden();
  await page.reload();
  await announce(page, 'accepted');
  await expect(strip).toBeHidden();
});

test('keeps quiet for a week after it is closed, but stays in the menu', async ({ phone }) => {
  const page = await phone(HOSTED, { android: true });
  const strip = page.locator('#install');
  for (const name of ['bread', 'milk', 'soap']) await addItem(page, name);
  await announce(page, 'dismissed');
  await strip.getByRole('button', { name: 'Close' }).click();
  await expect(strip).toBeHidden();

  const later = async (days: number) => {
    await page.evaluate((ms) => {
      const history = JSON.parse(localStorage.getItem('shoppie-install') ?? '{}');
      history.waitUntil -= ms;
      localStorage.setItem('shoppie-install', JSON.stringify(history));
    }, days * 86_400_000);
    await page.reload();
    await expect(page.locator('#add')).toBeEnabled();
    await announce(page, 'dismissed');
  };
  await later(6);
  await expect(strip).toBeHidden();
  await later(1);
  await expect(strip).toBeVisible();
  await strip.getByRole('button', { name: 'Add' }).click();
  await expect(strip).toBeHidden();
  await later(30);
  await expect(strip).toBeHidden();

  await page.locator('#langToggle').click();
  await page.getByRole('menuitem', { name: 'Add to home screen' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-asked', 'dismissed');
  await expect(page.locator('#langMenu')).toBeHidden();
});

test('does not mention it where the browser cannot do it', async ({ phone }) => {
  const page = await phone(HOSTED, { standalone: false });
  await announce(page, 'accepted');
  for (const name of ['bread', 'milk', 'soap']) await addItem(page, name);
  await expect(page.locator('#install')).toBeHidden();
  await page.locator('#langToggle').click();
  await expect(page.locator('#installMenu')).toBeHidden();
});

test('opens the editor from the shortcut behind the icon', async ({ phone, request }) => {
  const manifest = await (await request.get('/manifest.tr.webmanifest')).json();
  expect(manifest.shortcuts[0]).toMatchObject({ name: 'Ürün ekle', url: './?add' });
  expect(manifest.start_url).toBe('./');

  const page = await phone(`${HOSTED}?add`, { android: true });
  await expect(page.locator('#editor')).toBeVisible();
  expect(page.url()).toBe(HOSTED);
  await page.locator('#cancel').click();
  await page.reload();
  await expect(page.locator('#add')).toBeEnabled();
  await expect(page.locator('#editor')).toBeHidden();
  await page.locator('#langToggle').click();
  await page.locator('[data-lang=ja]').click();
  await expect(page.locator('link[rel=manifest]')).toHaveAttribute(
    'href',
    /\/manifest\.ja\.webmanifest$/,
  );
});
