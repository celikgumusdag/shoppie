import { readFileSync } from 'node:fs';
import { test as base, expect, type Page } from '@playwright/test';

const PICTURE = readFileSync('docs/screenshots/shopping-list-en.jpg');

/**
 * The app with every outside service faked: picture search, the pictures
 * themselves and the short-link database. Nothing leaves the machine.
 */
export const test = base.extend<{ app: Page }>({
  app: async ({ page, context }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    let shared: unknown = null;

    await context.route(
      (url) => url.hostname !== 'localhost',
      async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const json = (body: unknown) => route.fulfill({ json: body, headers: cors });

        if (url.hostname === 'cdnjs.cloudflare.com') {
          const file = url.pathname.split('/').pop();
          return route.fulfill({ path: `node_modules/sql.js/dist/${file}`, headers: cors });
        }
        if (url.hostname === 'pictures.test') {
          return route.fulfill({ body: PICTURE, contentType: 'image/jpeg', headers: cors });
        }
        if (url.hostname.endsWith('supabase.co')) {
          if (request.method() === 'OPTIONS') return json({});
          if (url.pathname.endsWith('create_shared_list')) {
            shared = request.postDataJSON().p_items;
            return json('11111111-2222-3333-4444-555555555555');
          }
          return json(shared);
        }
        const query = url.searchParams;
        if (query.get('action') === 'wbgetclaims') {
          const files = [0, 1, 2, 3].map((n) => ({
            rank: 'normal',
            mainsnak: { datavalue: { value: `${n}.jpg` } },
          }));
          return json({ claims: { P18: files } });
        }
        if (query.get('action') === 'wbgetentities') return json({ entities: {} });
        if (query.get('prop') === 'pageprops') {
          return json({ query: { pages: { 1: { pageprops: { wikibase_item: 'Q1' } } } } });
        }
        if (query.get('prop') === 'imageinfo') {
          const pages = (query.get('titles') ?? '').split('|').map((title) => ({
            title,
            imageinfo: [{ thumburl: `https://pictures.test/${title.slice(5)}` }],
          }));
          return json({ query: { pages: { ...pages } } });
        }
        return route.abort();
      },
    );
    await page.goto('/');
    await expect(page.locator('#add')).toBeEnabled();
    await use(page);
    expect(errors).toEqual([]);
  },
});

export const card = (page: Page, name: string) => page.locator('#list .card', { hasText: name });

export async function addItem(page: Page, name: string): Promise<void> {
  await page.locator('#add').click();
  await page.locator('#entry').fill(name);
  await page.locator('#save').click();
  await page.getByRole('button', { name: 'Save without picture' }).click();
  await expect(card(page, name)).toBeVisible();
}

export async function swipe(page: Page, name: string, distance: number): Promise<void> {
  const box = await card(page, name).boundingBox();
  if (!box) throw new Error(`No card for ${name}`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + distance, y, { steps: 6 });
  await page.mouse.up();
}

export { expect };
