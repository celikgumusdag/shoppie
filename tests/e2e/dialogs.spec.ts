import type { Page } from '@playwright/test';
import { addItem, card, expect, test } from './fixtures';

const LONG = 'W'.repeat(41);

/** Moves a real finger over the screen, and says how far the page went along. */
async function swipeUp(page: Page, y: number): Promise<number> {
  const session = await page.context().newCDPSession(page);
  const before = await page.evaluate(() => scrollY);
  const at = (to: number) => [{ x: 195, y: to }];
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(y) });
  for (let step = 1; step <= 10; step++) {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: at(y - step * 15),
    });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(300);
  return (await page.evaluate(() => scrollY)) - before;
}

test('keeps the page still behind every dialog', async ({ phone }) => {
  const page = await phone();
  for (let i = 1; i <= 9; i++) await addItem(page, `item ${i}`);
  await page.evaluate(() => scrollTo(0, 0));
  expect(await swipeUp(page, 600)).toBeGreaterThan(50);

  for (const [open, close] of [
    ['#add', '#cancel'],
    ['#newList', '#listCancel'],
    ['#share', '#shareCancel'],
    ['#deleteList', '#askButtons [value=no]'],
  ] as const) {
    await page.locator(open).click();
    await page.waitForTimeout(400);
    for (const y of [735, 400, 200]) expect(await swipeUp(page, y), `${open} at ${y}`).toBe(0);
    const before = await page.evaluate(() => scrollY);
    await page.mouse.move(195, 735);
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => scrollY), `${open} with a mouse`).toBe(before);
    await page.locator(close).click();
  }
  // And it scrolls again afterwards.
  await page.evaluate(() => scrollTo(0, 0));
  expect(await swipeUp(page, 600)).toBeGreaterThan(50);
});

test('still scrolls inside a dialog that is taller than the screen', async ({ phone }) => {
  const page = await phone();
  await addItem(page, 'soap');
  await page.setViewportSize({ width: 390, height: 420 });
  await page.locator('#share').click();
  await page.waitForTimeout(400);
  expect(await swipeUp(page, 300)).toBe(0);
  // At the end of the dialog the page doesn't take over.
  expect(await swipeUp(page, 300)).toBe(0);
  expect(await swipeUp(page, 300)).toBe(0);
  const inside = () => page.locator('#shareDialog').evaluate((dialog) => dialog.scrollTop);
  expect(await inside()).toBeGreaterThan(50);
});

test('keeps the name of a list short, but takes a whole link', async ({ phone }) => {
  const page = await phone();
  const input = page.locator('#listName');
  await page.locator('#newList').click();
  await input.pressSequentially('Weekend groceries for everybody');
  await expect(input).toHaveValue('Weekend groceries for eve');
  const link = `Look: https://example.com/#l=${'a'.repeat(80)}`;
  await input.fill(link);
  await expect(input).toHaveValue(link);
  await input.fill('Weekend');
  await page.locator('#listForm .primary').click();
  await page.locator('#renameList').click();
  await input.fill('');
  await input.pressSequentially('Weekend groceries for everybody');
  await page.locator('#listForm .primary').click();
  await expect(page.locator('.tab[aria-current]')).toHaveText('Weekend groceries for eve');
});

test('keeps very long names inside the screen', async ({ phone }) => {
  const page = await phone();
  await page.locator('#newList').click();
  await page.locator('#listName').fill(LONG);
  await page.locator('#listForm .primary').click();
  await addItem(page, LONG);
  const fits = async (selector: string) => {
    const { wide, right } = await page.locator(selector).evaluate((element) => ({
      wide: element.scrollWidth - element.clientWidth,
      right: element.getBoundingClientRect().right,
    }));
    expect(wide, selector).toBeLessThanOrEqual(0);
    expect(right, selector).toBeLessThanOrEqual(390);
  };
  await fits('.tab[aria-current]');
  const badge = await page.locator('.tab[aria-current] .badge').boundingBox();
  const row = await page.locator('#tabs').boundingBox();
  expect((badge?.x ?? 999) + (badge?.width ?? 0)).toBeLessThanOrEqual(
    (row?.x ?? 0) + (row?.width ?? 0),
  );

  await page.locator('#deleteList').click();
  await page.waitForTimeout(400);
  await fits('#ask');
  await page.locator('#askButtons [value=no]').click();
  await page.locator('#share').click();
  await page.waitForTimeout(400);
  await fits('#shareDialog');
  await page.locator('#shareCancel').click();
  await card(page, LONG).focus();
  await page.keyboard.press('Delete');
  await page.waitForTimeout(400);
  await fits('#ask');
});

test('waits for a tap in the field before bringing up the keyboard', async ({ app }) => {
  await app.locator('#add').click();
  await expect(app.locator('#editor')).toBeVisible();
  await expect(app.locator('#entry')).not.toBeFocused();
  await app.locator('#cancel').click();
  await addItem(app, 'milk');
  await card(app, 'milk').click();
  await expect(app.locator('#editor')).toBeVisible();
  await expect(app.locator('#entry')).not.toBeFocused();
});

test('closes a dialog on a tap next to it, like Cancel', async ({ app }) => {
  await addItem(app, 'milk');
  for (const [open, dialog] of [
    ['#add', '#editor'],
    ['#newList', '#listDialog'],
    ['#clear', '#ask'],
  ] as const) {
    await app.locator(open).click();
    // Around the card of the editor there is nothing to see, so a tap has to be on the card.
    const card = dialog === '#editor' ? '#form' : dialog;
    await app.locator(card).click({ position: { x: 20, y: 10 } });
    await expect(app.locator(dialog)).toBeVisible();
    await app.mouse.click(5, 5);
    await expect(app.locator(dialog)).toBeHidden();
  }
  await expect(card(app, 'milk')).toBeVisible();
});
