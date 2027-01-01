import type { Page } from '@playwright/test';
import { addItem, card, expect, HOSTED, showBought, swipe, test } from './fixtures';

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
  await page.locator('#shareSend').click();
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
  await app.getByRole('button', { name: 'Delete for everyone' }).click();
  await expect(app.locator('.tab')).toHaveCount(1);
  await expect(card(app, 'bread')).toBeVisible();
});

test('names the open list when it is empty and when an item is added', async ({ app }) => {
  const label = app.locator('#editorList');
  await newList(app, 'Cleaning');
  await expect(app.locator('#empty')).toContainText('Your Cleaning list is empty.');
  await app.locator('#add').click();
  await expect(label).toHaveText('Cleaning');
  await app.locator('#cancel').click();
  await addItem(app, 'soap');
  await app.locator('#add').click();
  await expect(label).toHaveText('Cleaning1');
  const box = async (selector: string) => {
    await app.locator('#editor').evaluate(async (element) => {
      await Promise.all(element.getAnimations().map((animation) => animation.finished));
    });
    const found = await app.locator(selector).boundingBox();
    if (!found) throw new Error(`${selector} is not visible`);
    return found;
  };
  const [name, form] = [await box('#editorList'), await box('#form')];
  // In the middle, and above the card instead of on it.
  expect(name.x + name.width / 2).toBeCloseTo(form.x + form.width / 2, 0);
  expect(name.y + name.height).toBeLessThan(form.y);
  const look = (selector: string) =>
    app.locator(selector).evaluate((element) => {
      const { backgroundColor, color, font, borderRadius, height } = getComputedStyle(element);
      return { backgroundColor, color, font, borderRadius, height };
    });
  expect(await look('#editorList')).toEqual(await look('.tab[aria-current]'));
  // Next to the name is outside the card.
  await app.mouse.click(form.x + 10, name.y + 10);
  await expect(app.locator('#editor')).toBeHidden();
  await card(app, 'soap').click();
  await expect(app.locator('#editor')).toBeVisible();
  await expect(label).toBeHidden();
});

test('explains what sharing means before the link goes out', async ({ phone }) => {
  const wife = await phone();
  await newList(wife, 'Cleaning');
  for (const name of ['soap', 'bleach', 'sponge', 'gloves']) await addItem(wife, name);
  await wife.evaluate(() => {
    Object.defineProperty(navigator, 'share', {
      value: async (data: ShareData) => {
        document.documentElement.dataset.sent = data.url;
      },
    });
  });
  const sent = () => wife.evaluate(() => document.documentElement.dataset.sent);
  const dialog = wife.locator('#shareDialog');
  await wife.setViewportSize({ width: 375, height: 500 });

  await wife.locator('#share').click();
  await expect(dialog.locator('#shareName')).toHaveText('Cleaning');
  // On a small phone the card scrolls, and has to start at the name.
  await expect.poll(() => dialog.evaluate((element) => element.scrollTop)).toBe(0);
  await expect(dialog.locator('#shareItems li')).toHaveText(['gloves', 'sponge', 'bleach', '+1']);
  await expect(dialog).toContainText('can also add, change and delete items');
  await dialog.locator('#shareCancel').click();
  await expect(dialog).toBeHidden();
  expect(await sent()).toBeUndefined();

  await wife.locator('#share').click();
  await dialog.getByRole('button', { name: 'Send list' }).click();
  await expect(dialog).toBeHidden();
  expect(await sent()).toContain('#l=');
});

test('says so when only a copy can be shared', async ({ phone }) => {
  const wife = await phone();
  await wife.context().route('**/rpc/**', (route) => route.abort());
  await addItem(wife, 'soap');
  await wife.locator('#share').click();
  await expect(wife.locator('#shareCopyNote')).toBeVisible();
  await expect(wife.locator('#sharePoints')).toBeHidden();
});

test('two phones keep one list together', async ({ phone }) => {
  const wife = await phone();
  await newList(wife, 'Cleaning');
  await addItem(wife, 'soap');
  const link = await shareLink(wife);
  expect(link).toContain(`${HOSTED}en/#l=`);

  const husband = await phone(link);
  await expect(card(husband, 'soap')).toBeVisible();
  await expect(husband.locator('.tab')).toHaveCount(1);

  await addItem(husband, 'bleach');
  await swipe(husband, 'soap', 200);
  await expect(husband.locator('#count')).toHaveText('1 item left');

  await comeBack(wife);
  await expect(card(wife, 'bleach')).toBeVisible();
  await expect(wife.locator('#count')).toHaveText('1 item left');

  await swipe(wife, 'bleach', -200);
  await wife.locator('#yes').click();
  await expect(card(wife, 'bleach')).toBeHidden();
  // The other phone finds out by itself, and a refresh keeps it that way.
  await expect(card(husband, 'bleach')).toBeHidden({ timeout: 15_000 });
  await husband.reload();
  await showBought(husband);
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
  await expect(husband.locator('#offlineNote')).toBeVisible();
  await husband.context().unroute('**/rpc/**');
  await comeBack(husband);
  await expect(husband.locator('#offlineNote')).toBeHidden();
  await comeBack(wife);
  await expect(wife.locator('#count')).toHaveText('All done 🎉');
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

async function threeLists(page: Page): Promise<void> {
  await newList(page, 'Kitchen');
  await newList(page, 'Bath');
  await expect(page.locator('.tab')).toHaveText(['Shopping list', 'Kitchen', 'Bath']);
}

async function middle(page: Page, name: string): Promise<{ x: number; y: number }> {
  const box = await tab(page, name).boundingBox();
  if (!box) throw new Error(`No tab ${name}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('changes the order of the lists by dragging with a finger', async ({ app }) => {
  await threeLists(app);
  const cdp = await app.context().newCDPSession(app);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    });
  const from = await middle(app, 'Bath');
  await touch('touchStart', from.x, from.y);
  await expect(app.locator('.tab.drag')).toHaveText('Bath');
  for (let x = from.x; x > 20; x -= 15) await touch('touchMove', x, from.y);
  await expect(app.locator('.tab')).toHaveText(['Bath', 'Shopping list', 'Kitchen']);
  await touch('touchEnd');
  await expect(app.locator('.tab.drag')).toHaveCount(0);
  // Saving takes a moment, so look again until a freshly opened page has the new order.
  await expect(async () => {
    const page = await app.context().newPage();
    await page.goto('/');
    await expect(page.locator('.tab')).toHaveText(['Bath', 'Shopping list', 'Kitchen'], {
      timeout: 1000,
    });
    await page.close();
  }).toPass();
});

test('changes the order with a mouse and the keyboard, without opening the list', async ({
  app,
}) => {
  await threeLists(app);
  const from = await middle(app, 'Kitchen');
  await app.mouse.move(from.x, from.y);
  await app.mouse.down();
  await app.mouse.move(10, from.y, { steps: 10 });
  await app.mouse.up();
  await expect(app.locator('.tab')).toHaveText(['Kitchen', 'Shopping list', 'Bath']);
  await expect(tab(app, 'Bath')).toHaveAttribute('aria-current', 'true');

  await tab(app, 'Kitchen').press('Alt+ArrowRight');
  await expect(app.locator('.tab')).toHaveText(['Shopping list', 'Kitchen', 'Bath']);
  await tab(app, 'Kitchen').click();
  await expect(tab(app, 'Kitchen')).toHaveAttribute('aria-current', 'true');
});

test('gives links a preview in the language of the sender', async ({ phone, request }) => {
  const wife = await phone();
  await newList(wife, 'Temizlik');
  await addItem(wife, 'sabun');
  await wife.locator('#langToggle').click();
  await wife.locator('[data-lang=tr]').click();
  await wife.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await wife.locator('#share').click();
  await wife.locator('#shareSend').click();
  await expect(wife.locator('#toast')).toBeVisible();
  const link = await wife.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain(`${HOSTED}tr/#l=`);

  const html = await (await request.get('/tr/')).text();
  expect(html).toContain('<meta property="og:title" content="Seninle bir liste paylaşıldı 🛒">');
  expect(html).toContain('share/tr.jpg');
  expect((await request.get('/share/tr.jpg')).ok()).toBe(true);

  // Somebody new starts in the same language, and keeps it on the main address.
  const husband = await phone(link);
  await expect(card(husband, 'sabun')).toBeVisible();
  await expect(husband.locator('#add')).toHaveText('Ürün ekle');
  await husband.goto(HOSTED);
  await expect(husband.locator('#add')).toHaveText('Ürün ekle');
  await expect(card(husband, 'sabun')).toBeVisible();
});
