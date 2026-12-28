import type { Page } from '@playwright/test';
import { addItem, card, expect, swipe, test } from './fixtures';

const rows = (page: Page) => page.locator('#list .name');

async function middle(page: Page, name: string) {
  const box = await card(page, name).boundingBox();
  if (!box) throw new Error(`No card for ${name}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  return (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    });
}

test('moves an item by holding it, for everyone who shares the list', async ({ phone }) => {
  const wife = await phone();
  for (const name of ['soap', 'bread', 'milk']) await addItem(wife, name);
  await expect(rows(wife)).toHaveText(['milk', 'bread', 'soap']);
  await wife.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await wife.locator('#share').click();
  await wife.locator('#shareSend').click();
  await expect(wife.locator('#toast')).toContainText('copied');
  const husband = await phone(await wife.evaluate(() => navigator.clipboard.readText()));
  await expect(rows(husband)).toHaveText(['milk', 'bread', 'soap']);

  const touch = await finger(wife);
  const from = await middle(wife, 'soap');
  const to = await middle(wife, 'milk');
  await touch('touchStart', from.x, from.y);
  await expect(wife.locator('.lift')).toHaveText(/soap/);
  for (let y = from.y; y > to.y - 20; y -= 12) await touch('touchMove', from.x, y);
  await expect(rows(wife)).toHaveText(['soap', 'milk', 'bread']);
  await touch('touchEnd');
  await expect(wife.locator('.lift')).toHaveCount(0);
  await expect(wife.locator('#editor')).toBeHidden();

  // The other phone finds out by itself.
  await expect(rows(husband)).toHaveText(['soap', 'milk', 'bread'], { timeout: 15_000 });
  await wife.reload();
  await expect(rows(wife)).toHaveText(['soap', 'milk', 'bread']);
});

test('holding without moving changes nothing, and a quick move scrolls', async ({ app }) => {
  for (let i = 1; i <= 12; i++) await addItem(app, `item ${i}.`);
  const before = await rows(app).allTextContents();
  const touch = await finger(app);
  const at = await middle(app, 'item 9.');
  await touch('touchStart', at.x, at.y);
  await expect(app.locator('.lift')).toHaveCount(1);
  await touch('touchEnd');
  await expect(app.locator('.lift')).toHaveCount(0);
  await expect(app.locator('#editor')).toBeHidden();

  await touch('touchStart', at.x, at.y);
  for (let y = at.y; y > at.y - 150; y -= 15) await touch('touchMove', at.x, y);
  await touch('touchEnd');
  await expect.poll(() => app.evaluate(() => scrollY)).toBeGreaterThan(50);
  expect(await rows(app).allTextContents()).toEqual(before);

  // Near the edge, the page scrolls along to reach the rest of the list.
  const height = await app.evaluate(() => document.documentElement.scrollHeight);
  await expect(async () => {
    // The page may still be gliding from the quick move.
    await app.evaluate(() => scrollTo(0, 0));
    await app.waitForTimeout(300);
    expect(await app.evaluate(() => scrollY)).toBe(0);
  }).toPass();
  const first = await middle(app, 'item 12.');
  await touch('touchStart', first.x, first.y);
  await expect(app.locator('.lift')).toHaveCount(1);
  const bottom = await app.evaluate(() => innerHeight - 40);
  for (let y = first.y; y < bottom; y += 20) await touch('touchMove', first.x, y);
  await expect(rows(app).last()).toHaveText('item 12.');
  // Past the end there is nothing to scroll to.
  await app.waitForTimeout(600);
  expect(await app.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
  await touch('touchEnd');
  await expect(app.locator('.lift')).toHaveCount(0);
  await expect(rows(app).last()).toHaveText('item 12.');
});

test('moves with a mouse and the keyboard, and keeps what is bought at the bottom', async ({
  app,
}) => {
  for (const name of ['soap', 'bread', 'milk']) await addItem(app, name);
  await swipe(app, 'soap', 200);
  await expect(app.locator('#count')).toHaveText('2 of 3 left to buy');
  const from = await middle(app, 'milk');
  await app.mouse.move(from.x, from.y);
  await app.mouse.down();
  await app.mouse.move(from.x, from.y + 400, { steps: 12 });
  await app.mouse.up();
  await expect(rows(app)).toHaveText(['bread', 'milk', 'soap']);
  await expect(app.locator('#editor')).toBeHidden();

  await card(app, 'milk').press('Alt+ArrowUp');
  await expect(rows(app)).toHaveText(['milk', 'bread', 'soap']);
  await expect(card(app, 'milk')).toBeFocused();
  await card(app, 'bread').press('Alt+ArrowDown');
  await expect(rows(app)).toHaveText(['milk', 'bread', 'soap']);
});
