import { readFileSync } from 'node:fs';
import {
  type BrowserContext,
  test as base,
  type Cookie,
  expect,
  type Page,
} from '@playwright/test';
import { startSupabase } from '../support/supabase';

const PICTURE = readFileSync('docs/screenshots/shopping-list-en.jpg');

type Supabase = Awaited<ReturnType<typeof startSupabase>>;

/** Not `localhost`, because links to that are refused; browsers do treat it the same. */
export const HOSTED = 'http://shoppie.localhost:4173/';

/**
 * Fakes every outside service: picture search and the pictures themselves. The
 * database is real, but in memory. Nothing leaves the machine.
 */
async function fakeServices(context: BrowserContext, supabase: Supabase): Promise<void> {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await context.route(
    (url) => !url.hostname.endsWith('localhost'),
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
        const name = url.pathname.split('/').pop() ?? '';
        const answer = await supabase.rpc(name, request.postDataJSON());
        // Like Supabase: no body when the function returns nothing.
        if (answer === undefined) return route.fulfill({ status: 204, headers: cors });
        return json(answer);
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
}

interface Device {
  /** Only there on an iPhone. */
  standalone?: boolean;
  android?: boolean;
  computer?: boolean;
  /** The version of Safari on an iPhone. */
  safari?: string;
  /** What adding the app to the home screen copied from Safari. */
  cookies?: Cookie[];
}

interface Fixtures {
  app: Page;
  /** Opens Shoppie on another phone, with its own storage. */
  phone: (url?: string, device?: Device) => Promise<Page>;
}

export const test = base.extend<Fixtures, { supabase: Supabase }>({
  supabase: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright needs the braces.
    async ({}, use) => {
      await use(await startSupabase());
    },
    { scope: 'worker' },
  ],
  app: async ({ page, context, supabase }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await fakeServices(context, supabase);
    await page.goto('/');
    await expect(page.locator('#add')).toBeEnabled();
    await use(page);
    expect(errors).toEqual([]);
  },
  phone: async ({ browser, contextOptions, supabase }, use) => {
    const contexts: BrowserContext[] = [];
    const errors: string[] = [];
    await use(async (url = HOSTED, device = {}) => {
      const context = await browser.newContext({
        ...contextOptions,
        permissions: ['clipboard-read', 'clipboard-write'],
        ...(device.safari && {
          userAgent: `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${device.safari} Mobile/15E148 Safari/604.1`,
        }),
        ...(device.computer && { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/158.0' }),
        ...(device.android && { userAgent: 'Mozilla/5.0 (Linux; Android 16) Chrome/158.0' }),
      });
      contexts.push(context);
      if (device.standalone !== undefined) {
        await context.addCookies(device.cookies ?? []);
        await context.addInitScript((standalone) => {
          Object.defineProperty(navigator, 'standalone', { value: standalone });
        }, device.standalone);
      }
      await fakeServices(context, supabase);
      const page = await context.newPage();
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(url);
      await expect(page.locator('#add')).toBeEnabled();
      return page;
    });
    for (const context of contexts) await context.close();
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
  // Rows glide to their new places; measured on the way, the finger would land on another one.
  await expect
    .poll(() =>
      page
        .locator('#list')
        .evaluate(
          (list) =>
            list.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length,
        ),
    )
    .toBe(0);
  const box = await card(page, name).boundingBox();
  if (!box) throw new Error(`No card for ${name}`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + distance, y, { steps: 6 });
  await page.mouse.up();
}

/** Unfolds what is bought. */
export const showBought = (page: Page) => page.locator('#list .fold button').click();

export { expect };
