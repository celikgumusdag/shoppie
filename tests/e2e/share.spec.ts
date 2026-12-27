import { addItem, card, expect, swipe, test } from './fixtures';

test('refuses links to a development server, and opens old links as read-only lists', async ({
  app,
}) => {
  await addItem(app, 'apples');
  // Sharing is refused on localhost, so only the reading side is driven from here.
  await app.locator('#share').click();
  await expect(app.locator('#toast')).toContainText('hosted Shoppie page');

  await app.goto(`/#shoppie=${encodeURIComponent(JSON.stringify(['pears', 'kiwis']))}`);
  await expect(app.locator('#sharedNote')).toBeVisible();
  await expect(app.locator('#add')).toBeHidden();
  await swipe(app, 'pears', 200);
  await expect(app.locator('#count')).toHaveText('1 of 2 left to buy');
  await app.reload();
  await expect(app.locator('#count')).toHaveText('1 of 2 left to buy');

  await app.locator('#share').click();
  await expect(card(app, 'apples')).toBeVisible();
});

test('explains a broken link', async ({ app }) => {
  await app.goto('/#shoppie=%7Bbroken');
  await expect(app.locator('#count')).toHaveText('This shared list link is invalid.');
});
