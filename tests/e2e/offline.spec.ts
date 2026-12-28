import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { addItem, card, expect, HOSTED, test } from './fixtures';

test.use({ serviceWorkers: 'allow' });

/** Nothing leaves the machine, least of all to the real database. */
test.beforeEach(({ context }) =>
  context.route(
    (url) => !url.hostname.endsWith('localhost'),
    (route) => route.abort(),
  ),
);

/** The offline copy is complete once its service worker is in charge of the page. */
const stored = (page: Page) =>
  page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');

const TYPES: Record<string, string> = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  json: 'application/json',
  wasm: 'application/wasm',
  svg: 'image/svg+xml',
};

/** Serves its own copy of the build under /shoppie/, like GitHub Pages, and can misbehave. */
async function startSite() {
  const folder = mkdtempSync(join(tmpdir(), 'shoppie-'));
  cpSync('dist', folder, { recursive: true });
  const site = {
    mode: 'fine' as 'fine' | 'down' | 'silent',
    caching: 'max-age=600',
    url: '',
    edit,
    stop,
  };
  const server = createServer((request, response) => {
    if (site.mode === 'down') return void request.socket.destroy();
    if (site.mode === 'silent') return;
    let file = new URL(request.url ?? '/', 'http://x').pathname.replace(/^\/shoppie\//, '');
    if (!file || file.endsWith('/')) file += 'index.html';
    try {
      const body = readFileSync(join(folder, file));
      const type = TYPES[file.split('.').pop() ?? ''] ?? 'application/octet-stream';
      response.writeHead(200, { 'content-type': type, 'cache-control': site.caching }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  function edit(file: string, change: (text: string) => string) {
    const path = join(folder, file);
    writeFileSync(path, change(readFileSync(path, 'utf8')));
  }
  function stop() {
    server.closeAllConnections();
    server.close();
  }
  await new Promise<void>((resolve) => server.listen(0, resolve));
  site.url = `http://localhost:${(server.address() as AddressInfo).port}/shoppie/`;
  return site;
}

test('opens without a connection, and sends what was added once there is one', async ({
  phone,
}) => {
  const wife = await phone();
  await addItem(wife, 'soap');
  await stored(wife);
  await wife.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await wife.locator('#share').click();
  await wife.locator('#shareSend').click();
  await expect(wife.locator('#toast')).toContainText('copied');
  const husband = await phone(await wife.evaluate(() => navigator.clipboard.readText()));
  await expect(card(husband, 'soap')).toBeVisible();

  await wife.context().setOffline(true);
  await wife.context().route('**/rpc/**', (route) => route.abort());
  await wife.reload();
  await expect(card(wife, 'soap')).toBeVisible();
  await addItem(wife, 'bleach');
  await expect(wife.locator('#offlineNote')).toBeVisible();
  await wife.reload();
  await expect(card(wife, 'bleach')).toBeVisible();

  await wife.context().unroute('**/rpc/**');
  await wife.context().setOffline(false);
  await expect(wife.locator('#offlineNote')).toBeHidden();
  await expect(card(husband, 'bleach')).toBeVisible({ timeout: 15_000 });
  expect(wife.url()).toContain(HOSTED);
});

test('opens every address offline, and does not wait for a network that never answers', async ({
  page,
}) => {
  const site = await startSite();
  // The browser's own cache may not help here.
  site.caching = 'no-store';
  try {
    await page.goto(site.url);
    await stored(page);
    site.mode = 'down';
    for (const path of ['', '?v=older', 'tr/', 'nl/', 'ja/', 'en/']) {
      await page.goto(site.url + path);
      await expect(page.locator('#add')).toBeEnabled();
    }
    await page.goto(
      `${site.url}#shoppie=${encodeURIComponent(JSON.stringify(['pears', 'kiwis']))}`,
    );
    await page.reload();
    await expect(card(page, 'pears')).toBeVisible();

    site.mode = 'silent';
    const start = Date.now();
    await page.goto(`${site.url}tr/`);
    await expect(page.locator('#add')).toBeEnabled();
    expect(Date.now() - start).toBeGreaterThan(2500);
    expect(Date.now() - start).toBeLessThan(6000);
  } finally {
    site.stop();
  }
});

test('a new version replaces the stored one, and leaves the storage of others alone', async ({
  page,
}) => {
  const site = await startSite();
  try {
    await page.goto(site.url);
    await stored(page);
    await page.evaluate(() => caches.open('another-game'));
    const [before] = await page.evaluate(() => caches.keys());

    site.edit('index.html', (html) => html.replace('<title>Shoppie', '<title data-new>Shoppie'));
    site.edit('sw.js', (code) => code.replace(/VERSION = '\w+'/, "VERSION = 'newer'"));
    // The server lets browsers keep a page for ten minutes; the address changes, as in index.html.
    await page.goto(`${site.url}?v=newer`);
    await expect(page.locator('title[data-new]')).toBeAttached();
    await expect
      .poll(() => page.evaluate(async () => (await caches.keys()).sort()))
      .toEqual(['another-game', 'shoppie-offline-newer']);
    expect(before).not.toBe('shoppie-offline-newer');

    site.mode = 'down';
    await page.goto(`${site.url}?v=later`);
    await expect(page.locator('title[data-new]')).toBeAttached();
    await expect(page.locator('#add')).toBeEnabled();
  } finally {
    site.stop();
  }
});
