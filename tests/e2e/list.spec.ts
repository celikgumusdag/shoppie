import { readFileSync } from 'node:fs';
import { addItem, card, expect, showBought, swipe, test } from './fixtures';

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
  await expect(app.locator('#count')).toHaveText('1 item left');
  await swipe(app, 'eggs', -200);
  await app.getByRole('button', { name: 'Delete item' }).click();
  await expect(app.locator('#count')).toHaveText('All done 🎉');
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

test('opens the editor when a card is tapped, and not after a swipe', async ({ app }) => {
  await addItem(app, 'rice');
  await swipe(app, 'rice', 200);
  await expect(app.locator('#count')).toHaveText('All done 🎉');
  await expect(app.locator('#editor')).toBeHidden();
  await showBought(app);
  await card(app, 'rice').click();
  await expect(app.locator('#entry')).toHaveValue('rice');
});

test('switches the whole interface to Dutch and remembers it', async ({ app }) => {
  await app.locator('#langToggle').click();
  await app.getByRole('menuitem', { name: 'Nederlands' }).click();
  await expect(app.locator('html')).toHaveAttribute('lang', 'nl');
  await app.reload();
  await expect(app.locator('html')).toHaveAttribute('lang', 'nl');
});

for (const { opener, field, save, text } of [
  {
    opener: '#add',
    field: '#entry',
    save: '#save',
    text: 'Lütfen eklemek istediğiniz ürünü yazın.',
  },
  {
    opener: '#newList',
    field: '#listName',
    save: '#listForm .primary',
    text: 'Lütfen listeye bir ad verin.',
  },
]) {
  test(`says in the language of the app that ${field} is empty`, async ({ app }) => {
    await app.locator('#langToggle').click();
    await app.locator('[data-lang=tr]').click();
    await app.locator(opener).click();
    const hint = app.locator(`${field}Hint`);
    await expect(hint).toBeHidden();
    await app.locator(field).fill('  ');
    await app.locator(save).click();
    await expect(hint).toHaveText(text);
    await expect(app.locator(field)).toBeFocused();
    await app.locator(field).fill('S');
    await expect(hint).toBeHidden();

    // It doesn't linger when the dialog is opened again.
    await app.locator(field).fill('');
    await app.locator(save).click();
    await expect(hint).toBeVisible();
    await app.locator('dialog[open]').getByRole('button', { name: 'İptal' }).click();
    await app.locator(opener).click();
    await expect(hint).toBeHidden();
  });
}

test('works in Japanese, also while a name is still being composed', async ({ app }) => {
  await app.locator('#langToggle').click();
  await app.getByRole('menuitem', { name: '日本語' }).click();
  await expect(app.locator('html')).toHaveAttribute('lang', 'ja');
  await expect(app.locator('#add')).toHaveText('商品を追加');
  await app.locator('#add').click();
  await app.locator('#entry').fill('りんご3個');
  await app.locator('#save').click();
  await app.locator('#picks button').first().click();
  await expect(app.locator('#count')).toHaveText('買うもの1点');

  await app.locator('#newList').click();
  await app.locator('#listName').click();
  const keyboard = await app.context().newCDPSession(app);
  const long = 'あ'.repeat(30);
  await keyboard.send('Input.imeSetComposition', {
    text: long,
    selectionStart: 30,
    selectionEnd: 30,
  });
  await expect(app.locator('#listName')).toHaveValue(long);
  await keyboard.send('Input.insertText', { text: long });
  await expect(app.locator('#listName')).toHaveValue('あ'.repeat(25));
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

for (const { sheet, opener, field } of [
  { sheet: '#editor', opener: '#add', field: '#entry' },
  { sheet: '#listDialog', opener: '#newList', field: '#listName' },
]) {
  test(`keeps ${sheet} still while an on-screen keyboard opens and closes`, async ({ app }) => {
    await app.locator(opener).click();
    const box = async (selector: string) => {
      const found = await app.locator(selector).boundingBox();
      if (!found) throw new Error(`${selector} is not visible`);
      return found;
    };
    // Desktop browsers have no keyboard to open, so report a shorter visible area.
    const keyboard = (height: number) =>
      app.evaluate((covered) => {
        const viewport = window.visualViewport as VisualViewport;
        Object.defineProperty(viewport, 'height', {
          configurable: true,
          get: () => window.innerHeight - covered,
        });
        viewport.dispatchEvent(new Event('resize'));
      }, height);
    await app.locator(sheet).evaluate(async (element) => {
      await Promise.all(element.getAnimations().map((animation) => animation.finished));
    });
    const visible = await app.evaluate(() => window.innerHeight - 380);
    const before = await box(sheet);
    // A floating card, not a sheet glued to the top edge.
    expect(before.y).toBeGreaterThan(60);

    // iOS pans the page when the field would end up behind the keyboard,
    // so it has to be clear of it before the keyboard is there.
    const input = await box(field);
    expect(input.y + input.height).toBeLessThan(visible);

    await keyboard(380);
    expect(await box(sheet)).toEqual(before);
    expect(before.y + before.height).toBeLessThanOrEqual(visible);
    await keyboard(0);
    expect(await box(sheet)).toEqual(before);
  });
}

test('explains the gestures in two lines, in every language', async ({ app }) => {
  await app.setViewportSize({ width: 390, height: 700 });
  await addItem(app, 'soap');
  for (const language of ['en', 'nl', 'tr', 'ja']) {
    await app.locator('#langToggle').click();
    await app.locator(`[data-lang=${language}]`).click();
    const lines = await app.locator('#hint').evaluate((hint) => {
      const range = document.createRange();
      range.selectNodeContents(hint);
      return new Set(Array.from(range.getClientRects(), (box) => Math.round(box.top))).size;
    });
    expect(lines, language).toBe(2);
  }
});

test('shows its version under the Add button', async ({ app }) => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  await expect(app.locator('#version')).toHaveText(`v${version}`);
});

test('folds away what is bought, and shows it again on a tap', async ({ app }) => {
  await addItem(app, 'milk');
  await addItem(app, 'bread');
  await swipe(app, 'milk', 200);
  await expect(card(app, 'milk')).toBeHidden();
  await expect(card(app, 'bread')).toBeVisible();
  await expect(app.locator('.fold button')).toHaveText('Bought (1)');

  await showBought(app);
  await expect(card(app, 'milk')).toBeVisible();
  await swipe(app, 'milk', 200);
  await expect(app.locator('.fold')).toHaveCount(0);
  await expect(card(app, 'milk')).toBeVisible();
});

test('shows the hint only the first few times', async ({ app }) => {
  await addItem(app, 'milk');
  await expect(app.locator('#hint')).toBeVisible();
  for (let open = 0; open < 5; open += 1) {
    await app.reload();
    await expect(card(app, 'milk')).toBeVisible();
  }
  await expect(app.locator('#hint')).toBeHidden();
});

test('shows what a product looks like when it has no picture', async ({ app }) => {
  await addItem(app, 'milk');
  await addItem(app, 'for grandma');
  await expect(card(app, 'milk').locator('.pic')).toHaveText('🥛');
  await expect(card(app, 'for grandma').locator('.pic')).toHaveText('F');
});

test('says goodbye to a bought item where it stands, then puts it away', async ({ app }) => {
  await addItem(app, 'bread');
  await addItem(app, 'eggs');
  const names = () => app.locator('#list li:not(.fold) .name').allInnerTexts();
  const before = await names();
  await swipe(app, before[0] ?? '', 200);
  // Still first, not already down with what was bought before.
  await expect(app.locator('#list li').first()).toHaveClass(/just-done/);
  expect(await names()).toEqual(before);
  await app.waitForTimeout(700);
  await expect(card(app, before[0] ?? '')).not.toBeInViewport();
  await expect(app.locator('#list li.just-done')).toBeVisible();
  // Afterwards it is below the others, under the fold.
  await expect(app.locator('#list li.just-done')).toHaveCount(0);
  await expect(app.locator('#list li .name').last()).toHaveText(before[0] ?? '');
});
