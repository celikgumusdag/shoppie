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

test('suggests the home screen on Android after the second item, until it is answered', async ({
  phone,
}) => {
  const page = await phone(HOSTED, { android: true });
  const strip = page.locator('#install');
  await announce(page, 'accepted');
  await addItem(page, 'bread');
  await expect(strip).toBeHidden();
  await addItem(page, 'milk');
  await expect(strip).toContainText('Don’t lose Shoppie');
  await page.reload();
  await announce(page, 'accepted');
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
  await later(7);
  await strip.getByRole('button', { name: 'Close' }).click();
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

test('shows an iPhone where to tap, and stops once the app is there', async ({ phone }) => {
  const safari = await phone(HOSTED, { standalone: false, safari: '27.0' });
  const strip = safari.locator('#install');
  const guide = safari.locator('#installGuide');
  await safari.locator('#langToggle').click();
  await safari.locator('[data-lang=tr]').click();
  for (const name of ['ekmek', 'süt', 'sabun']) {
    await safari.locator('#add').click();
    await safari.locator('#entry').fill(name);
    await safari.locator('#save').click();
    await safari.locator('#save').click();
    await expect(safari.locator('#editor')).toBeHidden();
  }
  await strip.getByRole('button', { name: 'Nasıl?' }).click();
  // The phone is set to English, and so are the menus of Safari.
  await expect(guide).toContainText('Menüye, sonra “Share” seçeneğine dokunun.');
  await expect(guide).toContainText('Add to Home Screen');
  await guide.getByRole('button', { name: 'Sonra' }).click();
  await expect(strip).toBeHidden();

  const cookies = await safari.context().cookies(`${HOSTED}device.html`);
  const app = await phone(HOSTED, { standalone: true, safari: '27.0', cookies });
  await expect(app.locator('#toast')).toContainText('Safari’deki listeleriniz burada');
  await expect(app.locator('#install')).toBeHidden();
  await app.locator('#langToggle').click();
  await expect(app.locator('#installMenu')).toBeHidden();

  await safari.reload();
  await expect
    .poll(() => safari.evaluate(() => localStorage.getItem('shoppie-install')))
    .toContain('"installed":true');
  // Still to be found by somebody who removed the app.
  await safari.locator('#langToggle').click();
  await safari.locator('#installMenu').click();
  await expect(guide).toBeVisible();
});

test('leaves somebody alone who only opened a link', async ({ phone }) => {
  const wife = await phone();
  await addItem(wife, 'bread');
  await wife.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await wife.locator('#share').click();
  await wife.locator('#shareSend').click();
  await expect(wife.locator('#toast')).toContainText('copied');
  const link = await wife.evaluate(() => navigator.clipboard.readText());

  const guest = await phone(link, { android: true });
  const strip = guest.locator('#install');
  await expect(guest.locator('#list .card')).toHaveCount(1);
  await announce(guest, 'accepted');
  for (const name of ['milk', 'soap', 'salt']) await addItem(guest, name);
  await expect(strip).toBeHidden();

  // A list of their own makes them somebody who keeps lists here.
  await guest.locator('#newList').click();
  await guest.locator('#listName').fill('Mine');
  await guest.locator('#listForm .primary').click();
  for (const name of ['tea', 'rice']) await addItem(guest, name);
  await expect(strip).toBeVisible();
});
