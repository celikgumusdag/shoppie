import type { Page } from '@playwright/test';
import { addItem, card, expect, test } from './fixtures';

/** Drags a finger straight down from the middle of the screen. */
async function pull(page: Page, distance: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y = 0) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: 190, y }],
    });
  await touch('touchStart', 300);
  for (let y = 20; y <= distance; y += 20) await touch('touchMove', 300 + y);
  await touch('touchEnd');
}

const mark = (page: Page) => page.evaluate(() => Object.assign(window, { before: true }));
const marked = (page: Page) => page.evaluate(() => 'before' in window);

test('reloads when the page is pulled down far enough', async ({ app }) => {
  await addItem(app, 'milk');
  await mark(app);
  const top = (selector: string) =>
    app.locator(selector).evaluate((element) => element.getBoundingClientRect().top);
  const [list, add] = [await top('#list'), await top('#add')];
  await pull(app, 240);
  await expect(app.locator('#refresh')).toHaveClass(/spinning/);
  // The page comes down with the indicator, which fits in the room above it.
  expect(await top('#list')).toBeGreaterThan(list + 60);
  expect(await top('#add')).toBe(add);
  await expect.poll(() => marked(app).catch(() => true)).toBe(false);
  await expect(card(app, 'milk')).toBeVisible();
});

test('stays when the pull is short', async ({ app }) => {
  await mark(app);
  await pull(app, 80);
  await app.waitForTimeout(800);
  expect(await marked(app)).toBe(true);
  await expect(app.locator('header')).toHaveCSS('translate', 'none');
});
