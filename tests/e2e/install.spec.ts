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

test('appears on Android at the first item, and stays until Shoppie is added', async ({
  phone,
}) => {
  const page = await phone(HOSTED, { android: true });
  const strip = page.locator('#install');
  await announce(page, 'dismissed');
  await expect(strip).toBeHidden();
  await page.locator('#add').click();
  await page.locator('#cancel').click();
  await expect(strip).toContainText('Don’t lose Shoppie');
  await expect(strip.getByRole('button')).toHaveCount(1);

  // Saying no in Chrome's window changes nothing, and neither does coming back.
  await strip.getByRole('button', { name: 'Add' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-asked', 'dismissed');
  await expect(strip).toBeVisible();
  await page.reload();
  await expect(strip).toBeVisible();

  await announce(page, 'accepted');
  await strip.getByRole('button', { name: 'Add' }).click();
  await expect(strip).toBeHidden();
  await page.reload();
  await page.locator('#add').click();
  await page.locator('#cancel').click();
  await expect(strip).toBeHidden();

  // Chrome only asks again once Shoppie was removed from the phone.
  await announce(page, 'accepted');
  await expect(strip).toBeVisible();
});

test('believes Chrome when it finds Shoppie on the phone, but not when it finds nothing', async ({
  phone,
}) => {
  const page = await phone(HOSTED, { android: true });
  const strip = page.locator('#install');
  const found = (apps: number) =>
    page.evaluate((count) => {
      const answer = async () => Array(count).fill({ platform: 'webapp' });
      Object.defineProperty(navigator, 'getInstalledRelatedApps', {
        configurable: true,
        value: answer,
      });
      document.dispatchEvent(new Event('visibilitychange'));
    }, apps);
  await page.locator('#newList').click();
  await page.locator('#listCancel').click();
  await expect(strip).toBeVisible();
  await found(1);
  await expect(strip).toBeHidden();
  await found(0);
  await page.waitForTimeout(300);
  await expect(strip).toBeHidden();
});

test('helps in browsers without a window, and sees the app open there', async ({ phone }) => {
  const page = await phone(HOSTED, { android: true });
  const strip = page.locator('#install');
  const guide = page.locator('#installGuide');
  await page.locator('#newList').click();
  await page.locator('#listCancel').click();
  await strip.getByRole('button', { name: 'Add' }).click();
  await expect(guide).toContainText('Open the menu of your browser.');
  await guide.getByRole('button', { name: 'Close' }).click();
  await expect(strip).toBeVisible();
  await strip.getByRole('button', { name: 'Add' }).click();
  await guide.getByRole('button', { name: 'Done, I added it' }).click();
  await expect(strip).toBeHidden();

  const daysLater = async (days: number) => {
    await page.clock.setFixedTime(Date.now() + days * 86_400_000);
    await page.reload();
    await page.locator('#add').click();
    await page.locator('#cancel').click();
  };
  await daysLater(2);
  await expect(strip).toBeHidden();
  // It was never opened, so it probably isn't there.
  await daysLater(4);
  await expect(strip).toBeVisible();
});

test('stays away from lists that are only to look at', async ({ phone }) => {
  const page = await phone(HOSTED, { android: true });
  await page.locator('#add').click();
  await page.locator('#cancel').click();
  await expect(page.locator('#install')).toBeVisible();
  await page.goto('about:blank');
  await page.goto(`${HOSTED}#shoppie=${encodeURIComponent(JSON.stringify(['pears']))}`);
  await expect(page.locator('#sharedNote')).toBeVisible();
  await announce(page, 'accepted');
  await expect(page.locator('#install')).toBeHidden();
});

test('says nothing on a computer', async ({ phone }) => {
  const page = await phone(HOSTED, { computer: true });
  await addItem(page, 'bread');
  await expect(page.locator('#install')).toBeHidden();
});

test('opens the editor from the shortcut behind the icon', async ({ phone, request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest.shortcuts[0]).toMatchObject({ name: 'Add item', url: './?add' });
  expect(manifest.start_url).toBe('./');
  expect(manifest.related_applications).toHaveLength(1);
  expect(manifest.related_applications[0].url).toMatch(/\/shoppie\/manifest\.webmanifest$/);

  const page = await phone(`${HOSTED}?add`, { android: true });
  await expect(page.locator('#editor')).toBeVisible();
  expect(page.url()).toBe(HOSTED);
  await page.locator('#cancel').click();
  await page.reload();
  await expect(page.locator('#add')).toBeEnabled();
  await expect(page.locator('#editor')).toBeHidden();
});

test('shows an iPhone where to tap, until the app has been opened', async ({ phone }) => {
  const safari = await phone(HOSTED, { standalone: false, safari: '27.0' });
  const strip = safari.locator('#install');
  const guide = safari.locator('#installGuide');
  await safari.locator('#langToggle').click();
  await safari.locator('[data-lang=tr]').click();
  await expect(strip).toBeHidden();
  await safari.locator('#add').click();
  await safari.locator('#cancel').click();
  await strip.getByRole('button', { name: 'Nasıl?' }).click();
  // The phone is set to English, and so are the menus of Safari.
  await expect(guide).toContainText('Menüye, sonra “Share” seçeneğine dokunun.');
  await expect(guide).toContainText('Add to Home Screen');
  await expect(guide.locator('#guideAdded')).toBeHidden();
  await guide.getByRole('button', { name: 'Kapat' }).click();
  await expect(strip).toBeVisible();

  await expect
    .poll(async () => (await safari.context().cookies(`${HOSTED}device.html`)).length)
    .toBe(2);
  const cookies = await safari.context().cookies(`${HOSTED}device.html`);
  const app = await phone(HOSTED, { standalone: true, safari: '27.0', cookies });
  await app.locator('#add').click();
  await app.locator('#cancel').click();
  await expect(app.locator('#install')).toBeHidden();
  await expect(async () => {
    await safari.reload();
    await expect(strip).toBeHidden({ timeout: 1500 });
  }).toPass();

  // Nothing heard from the app for three days: it was removed.
  await safari.clock.setFixedTime(Date.now() + 3.1 * 86_400_000);
  await safari.reload();
  await safari.locator('#add').click();
  await safari.locator('#cancel').click();
  await expect(strip).toBeVisible();
});

test('leaves somebody alone who only opened a link', async ({ phone }) => {
  const wife = await phone();
  await addItem(wife, 'bread');
  await wife.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await wife.locator('#share').click();
  await wife.locator('#shareSend').click();
  await expect(wife.locator('#toast')).toContainText('copied');
  const guest = await phone(await wife.evaluate(() => navigator.clipboard.readText()), {
    android: true,
  });
  await expect(guest.locator('#list .card')).toHaveCount(1);
  await announce(guest, 'accepted');
  await expect(guest.locator('#install')).toBeHidden();
  await guest.locator('#add').click();
  await guest.locator('#cancel').click();
  await expect(guest.locator('#install')).toBeVisible();
});
