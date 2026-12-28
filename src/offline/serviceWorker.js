/**
 * Lets Shoppie open without a connection. The build fills in the two constants
 * and writes this file as sw.js, see offlineCopy() in vite.config.ts.
 *
 * Every version is stored as one complete set, so a page never meets files of
 * another version. Online, the page itself always comes from the network first.
 */
const VERSION = '__VERSION__';
const FILES = [];

// The games on the same github.io address share this storage: only touch our own.
const PREFIX = 'shoppie-offline-';
const CACHE = PREFIX + VERSION;
/** A phone that barely has a signal shouldn't keep anybody waiting in the shop. */
const PATIENCE_MS = 3000;

const root = new URL('./', self.location.href);
const stored = new Set(FILES.map((file) => new URL(file, root).href));
const isPage = (file) => file === './' || file.endsWith('/');

self.addEventListener('install', (event) => {
  event.waitUntil(store().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(removeOldVersions().then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  if (!stored.has(url.href)) return;
  // device.html opens in a frame, and never has to come from the network.
  if (request.destination === 'document') event.respondWith(openPage(request, url.href));
  else event.respondWith(fromCache(url.href).then((found) => found ?? fetch(request)));
});

async function store() {
  const cache = await caches.open(CACHE);
  const script = FILES.find((file) => /^assets\/index-.*\.js$/.test(file));
  await Promise.all(
    FILES.map(async (file) => {
      // Files in assets/ get another name when they change; the others can be outdated.
      const response = await fetch(file, file.startsWith('assets/') ? {} : { cache: 'reload' });
      if (!response.ok) throw new Error(`${file}: ${response.status}`);
      if (isPage(file) && !(await response.clone().text()).includes(script)) {
        throw new Error(`${file} is not of this version yet.`);
      }
      await cache.put(new URL(file, root).href, response);
    }),
  );
}

async function removeOldVersions() {
  const names = await caches.keys();
  const old = names.filter((name) => name.startsWith(PREFIX) && name !== CACHE);
  await Promise.all(old.map((name) => caches.delete(name)));
}

async function fromCache(address) {
  return (await caches.open(CACHE)).match(address);
}

/** The newest page, or the stored one when the network fails or takes too long. */
async function openPage(request, address) {
  const network = fetch(request);
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS));
  try {
    const response = await Promise.race([network, late]);
    if (response && response.status < 500) return response;
  } catch {
    // No connection.
  }
  return (await fromCache(address)) ?? network;
}
