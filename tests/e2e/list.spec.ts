import { addItem, card, expect, swipe, test } from './fixtures';

test('adds an item with a suggested picture and keeps it after a reload', async ({ app }) => {
  await app.locator('#add').click();
  await app.locator('#entry').fill('milk');
  await app.locator('#save').click();
  await app.locator('#picks button').first().click();
  await expect(card(app, 'milk').locator('img')).toHaveAttribute('src', /^data:image\/jpeg/);
  await app.reload();
  await expect(card(app, 'milk')).toBeVisible();
});

test('marks bought by swiping right and deletes by swiping left', async ({ app }) => {
  await addItem(app, 'bread');
  await addItem(app, 'eggs');
  await swipe(app, 'bread', 200);
  await expect(app.locator('#count')).toHaveText('1 of 2 left to buy');
  await swipe(app, 'eggs', -200);
  await app.getByRole('button', { name: 'Delete item' }).click();
  await expect(app.locator('#count')).toHaveText('0 of 1 left to buy');
});

test('edits from the keyboard and empties the list after confirming', async ({ app }) => {
  await addItem(app, 'soup');
  await card(app, 'soup').press('Enter');
  await app.locator('#entry').fill('tomato soup');
  await app.locator('#save').click();
  await app.getByRole('button', { name: 'Save without picture' }).click();
  await expect(card(app, 'tomato soup')).toBeVisible();
  await app.getByRole('button', { name: 'Empty the whole list' }).click();
  await app.locator('#yes').click();
  await expect(app.locator('#empty')).toBeVisible();
});

test('opens the editor when a card is held', async ({ app }) => {
  await addItem(app, 'rice');
  await card(app, 'rice').hover();
  await app.mouse.down();
  await expect(app.locator('#editor')).toBeVisible();
  await app.mouse.up();
  await expect(app.locator('#entry')).toHaveValue('rice');
});

test('switches the whole interface to Dutch and remembers it', async ({ app }) => {
  await app.locator('#langToggle').click();
  await app.getByRole('menuitem', { name: 'Nederlands' }).click();
  await expect(app.locator('html')).toHaveAttribute('lang', 'nl');
  await app.reload();
  await expect(app.locator('html')).toHaveAttribute('lang', 'nl');
});

test('enlarges a picture on your own list when it is tapped', async ({ app }) => {
  await app.locator('#add').click();
  await app.locator('#entry').fill('apple');
  await app.locator('#save').click();
  await app.locator('#picks button').first().click();

  await card(app, 'apple').locator('img').click();
  await expect(app.locator('dialog.viewer')).toBeVisible();
  await app.locator('dialog.viewer button').click();
  await expect(app.locator('dialog.viewer')).toBeHidden();
  await expect(app.locator('#editor')).toBeHidden();
});

test('keeps the editor above an on-screen keyboard', async ({ app }) => {
  await app.locator('#add').click();
  // Desktop browsers have no keyboard to open, so report a shorter visible area.
  await app.evaluate(() => {
    const viewport = window.visualViewport as VisualViewport;
    Object.defineProperty(viewport, 'height', { get: () => window.innerHeight - 300 });
    viewport.dispatchEvent(new Event('resize'));
  });
  const visible = await app.evaluate(() => window.innerHeight - 300);
  const bottom = async () => {
    const box = await app.locator('#editor').boundingBox();
    return box ? box.y + box.height : Number.POSITIVE_INFINITY;
  };
  await expect.poll(bottom).toBeLessThanOrEqual(visible + 1);
});
