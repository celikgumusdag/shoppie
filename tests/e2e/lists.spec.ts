import type { Page } from '@playwright/test';
import { addItem, card, expect, HOSTED, swipe, test } from './fixtures';

const tab = (page: Page, name: string) => page.locator('.tab', { hasText: name });

async function newList(page: Page, name: string): Promise<void> {
  await page.locator('#newList').click();
  await page.locator('#listName').fill(name);
  await page.locator('#listForm .primary').click();
  await expect(tab(page, name)).toHaveAttribute('aria-current', 'true');
}

async function shareLink(page: Page): Promise<string> {
  // The share menu of a phone can't be driven, so this takes the clipboard route.
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await page.locator('#share').click();
  await expect(page.locator('#toast')).toContainText('copied');
  return page.evaluate(() => navigator.clipboard.readText());
}

/** Coming back to the app looks for changes right away. */
const comeBack = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

test('keeps several lists apart, and renames and deletes them', async ({ app }) => {
  await addItem(app, 'bread');
  await newList(app, 'Cleaning');
  await expect(app.locator('#empty')).toBeVisible();
  await addItem(app, 'soap');
  await tab(app, 'Shopping list').click();
  await expect(card(app, 'bread')).toBeVisible();
  await expect(card(app, 'soap')).toBeHidden();

  await tab(app, 'Cleaning').click();
  await app.reload();
  await expect(card(app, 'soap')).toBeVisible();
  await app.locator('#renameList').click();
  await app.locator('#listName').fill('Bathroom');
  await app.locator('#listForm .primary').click();
  await expect(tab(app, 'Bathroom')).toBeVisible();

  await app.locator('#deleteList').click();
  await app.locator('#yes').click();
  await expect(app.locator('.tab')).toHaveCount(1);
  await expect(card(app, 'bread')).toBeVisible();
});

test('two phones keep one list together', async ({ phone }) => {
  const wife = await phone();
  await newList(wife, 'Cleaning');
  await addItem(wife, 'soap');
  const link = await shareLink(wife);
  expect(link).toContain(`${HOSTED}#l=`);

  const husband = await phone(link);
  await expect(card(husband, 'soap')).toBeVisible();
  await expect(husband.locator('.tab')).toHaveCount(1);
  await expect(husband.locator('#liveNote')).toContainText('everyone can edit');

  await addItem(husband, 'bleach');
  await swipe(husband, 'soap', 200);
  await expect(husband.locator('#count')).toHaveText('1 of 2 left to buy');

  await comeBack(wife);
  await expect(card(wife, 'bleach')).toBeVisible();
  await expect(wife.locator('#count')).toHaveText('1 of 2 left to buy');

  await swipe(wife, 'bleach', -200);
  await wife.locator('#yes').click();
  await expect(card(wife, 'bleach')).toBeHidden();
  // The other phone finds out by itself, and a refresh keeps it that way.
  await expect(card(husband, 'bleach')).toBeHidden({ timeout: 15_000 });
  await husband.reload();
  await expect(card(husband, 'soap')).toBeVisible();
  await expect(card(husband, 'bleach')).toBeHidden();
});

test('sends offline changes once there is a connection', async ({ phone }) => {
  const wife = await phone();
  await addItem(wife, 'soap');
  const husband = await phone(await shareLink(wife));
  await expect(card(husband, 'soap')).toBeVisible();

  await husband.context().route('**/rpc/**', (route) => route.abort());
  await swipe(husband, 'soap', 200);
  await expect(husband.locator('#liveNote')).toContainText('Offline');
  await husband.context().unroute('**/rpc/**');
  await comeBack(husband);
  await expect(husband.locator('#liveNote')).toContainText('Shared');
  await comeBack(wife);
  await expect(wife.locator('#count')).toHaveText('0 of 1 left to buy');
});

test('joins a list by pasting its link, without losing your own', async ({ phone }) => {
  const wife = await phone();
  await newList(wife, 'Cleaning');
  await addItem(wife, 'soap');
  const link = await shareLink(wife);

  const husband = await phone();
  await addItem(husband, 'bread');
  await husband.locator('#newList').click();
  await husband.locator('#listName').fill(`Look: ${link}`);
  await husband.locator('#listForm .primary').click();
  await expect(card(husband, 'soap')).toBeVisible();
  await expect(husband.locator('.tab')).toHaveCount(2);

  // Leaving the list only removes it here.
  await husband.locator('#deleteList').click();
  await husband.getByRole('button', { name: 'Only remove from this device' }).click();
  await expect(card(husband, 'bread')).toBeVisible();
  await wife.reload();
  await expect(card(wife, 'soap')).toBeVisible();
});

test('deletes a list for everyone', async ({ phone }) => {
  const wife = await phone();
  await newList(wife, 'Cleaning');
  await addItem(wife, 'soap');
  const link = await shareLink(wife);
  const husband = await phone(link);
  await expect(card(husband, 'soap')).toBeVisible();

  await wife.locator('#deleteList').click();
  await wife.getByRole('button', { name: 'Delete for everyone' }).click();
  await expect(tab(wife, 'Cleaning')).toBeHidden();
  await comeBack(husband);
  await expect(husband.locator('#toast')).toContainText('deleted for everyone');
  await expect(card(husband, 'soap')).toBeHidden();

  const late = await phone(link);
  await expect(late.locator('#toast')).toContainText('no longer exists');
});

test('a tab in the background does not undo what another tab saved', async ({ phone }) => {
  const first = await phone();
  await addItem(first, 'bread');
  const second = await first.context().newPage();
  await second.goto(HOSTED);
  await addItem(second, 'eggs');
  await comeBack(first);
  await expect(card(first, 'eggs')).toBeVisible();
  await expect(card(first, 'bread')).toBeVisible();
});
