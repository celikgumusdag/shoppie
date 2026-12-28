import type { DeviceSync } from './DeviceSync';
import { isRemoteId, newRemoteId } from './LiveLists';

const COOKIE = 'shoppie-device';
const LANGUAGE_COOKIE = 'shoppie-lang';
const YEAR_S = 34_560_000;
const PATIENCE_MS = 8000;

/**
 * An iPhone keeps the storage of Safari and of an app on the home screen apart. Only
 * cookies are copied, once, when the app is added. So Safari keeps a key in a cookie,
 * and the app finds it there and joins the same lists.
 *
 * Other browsers share their storage with the app and don't need this. Returns whether
 * this is an app that has just found its Safari.
 */
export async function connectDevice(
  sync: DeviceSync,
  known: string | null,
  /** The language goes along, so the app starts in the one chosen in Safari. */
  language: { current: string; adopt: (language: string) => void },
): Promise<boolean> {
  if (!('standalone' in navigator)) return false;
  if (navigator.standalone) {
    if (known) return false;
    const found = await withCookies(async (page) => {
      const chosen = read(page, LANGUAGE_COOKIE);
      if (chosen) language.adopt(chosen);
      const key = readKey(page);
      if (key) await sync.connect(key);
      return Boolean(key);
    });
    return Boolean(found);
  }
  await withCookies(async (page) => {
    const key = known ?? readKey(page) ?? newRemoteId();
    await sync.connect(key);
    // Every visit, because Safari forgets such cookies after a week.
    write(page, COOKIE, key);
    write(page, LANGUAGE_COOKIE, language.current);
  });
  return false;
}

/** For when another language is chosen in Safari before the app is added. */
export async function passOnLanguage(language: string): Promise<void> {
  if (!('standalone' in navigator) || navigator.standalone) return;
  await withCookies((page) => write(page, LANGUAGE_COOKIE, language));
}

function write(page: Document, name: string, value: string): void {
  const path = new URL(page.URL).pathname;
  page.cookie = `${name}=${value}; path=${path}; max-age=${YEAR_S}; samesite=strict; secure`;
}

function read(page: Document, name: string): string | null {
  return page.cookie.match(new RegExp(`(?:^|; )${name}=([^;]+)`))?.[1] ?? null;
}

function readKey(page: Document): string | null {
  const value = read(page, COOKIE);
  return value && isRemoteId(value) ? value : null;
}

/**
 * Browsers send cookies along with every request. This one belongs to the address of an
 * empty page only, which the offline copy answers without asking the server.
 */
async function withCookies<T>(use: (page: Document) => T | Promise<T>): Promise<T | null> {
  const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!manifest) return null;
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.src = new URL('device.html', manifest.href).href;
  try {
    await new Promise<void>((resolve, reject) => {
      frame.onload = () => resolve();
      setTimeout(() => reject(new Error('device.html does not load.')), PATIENCE_MS);
      document.body.append(frame);
    });
    const page = frame.contentDocument;
    return page?.URL === frame.src ? await use(page) : null;
  } catch (error) {
    console.warn(error);
    return null;
  } finally {
    frame.remove();
  }
}
