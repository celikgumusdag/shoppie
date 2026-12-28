import type { Page } from '@playwright/test';
import { addItem, card, expect, HOSTED, test } from './fixtures';

const tab = (page: Page, name: string) => page.locator('.tab', { hasText: name });

async function newList(page: Page, name: string): Promise<void> {
  await page.locator('#newList').click();
  await page.locator('#listName').fill(name);
  await page.locator('#listForm .primary').click();
  await expect(tab(page, name)).toBeVisible();
}

const deviceCookies = async (page: Page) =>
  (await page.context().cookies(`${HOSTED}device.html`)).filter(
    ({ name }) => name === 'shoppie-device',
  );

/** Coming back to the app looks for changes right away. */
const comeBack = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

test('a list that opens in Safari also shows up in the app on the home screen', async ({
  phone,
}) => {
  const safari = await phone(HOSTED, { standalone: false });
  await newList(safari, 'AH');
  await addItem(safari, 'milk');
  await expect.poll(async () => (await deviceCookies(safari)).length).toBe(1);
  await safari.waitForTimeout(1000);

  // Adding to the home screen copies the cookies, and nothing else.
  const app = await phone(HOSTED, { standalone: true, cookies: await deviceCookies(safari) });
  await expect(tab(app, 'AH')).toBeVisible();
  await expect(card(app, 'milk')).toBeVisible();
  await newList(app, 'X list');

  const wife = await phone();
  await newList(wife, 'Y list');
  await addItem(wife, 'bread');
  await wife.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await wife.locator('#share').click();
  await wife.locator('#shareSend').click();
  await expect(wife.locator('#toast')).toContainText('copied');
  const link = await wife.evaluate(() => navigator.clipboard.readText());

  // WhatsApp opens the link in Safari.
  await safari.goto('about:blank');
  await safari.goto(link);
  await expect(tab(safari, 'Y list')).toBeVisible();
  await expect(tab(safari, 'X list')).toBeVisible();

  await expect(async () => {
    await comeBack(app);
    await expect(tab(app, 'Y list')).toBeVisible({ timeout: 1000 });
  }).toPass();
  await tab(app, 'Y list').click();
  await expect(card(app, 'bread')).toBeVisible();
  await expect(tab(wife, 'X list')).toBeHidden();
});

test('keeps the key of the device out of links and requests', async ({ phone }) => {
  const safari = await phone(HOSTED, { standalone: false });
  await expect.poll(async () => (await deviceCookies(safari)).length).toBe(1);
  const [cookie] = await deviceCookies(safari);
  expect(cookie?.path).toBe('/device.html');
  expect(await safari.evaluate(() => document.cookie)).toBe('');
  expect(safari.url()).toBe(HOSTED);
  const reload = safari.waitForRequest(HOSTED);
  await safari.reload();
  expect((await (await reload).allHeaders()).cookie).toBeUndefined();
});

test('leaves phones alone where the app and the browser share their storage', async ({ phone }) => {
  const android = await phone();
  await newList(android, 'AH');
  await android.waitForTimeout(1500);
  expect(await deviceCookies(android)).toHaveLength(0);
});
