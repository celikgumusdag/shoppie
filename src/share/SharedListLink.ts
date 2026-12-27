import type { SharedItem } from '../domain/ShoppingItem';

const PARAMETER = 'shoppie';
const MAX_URL_LENGTH = 48000;
const MAX_ITEMS = 200;
const MAX_NAME_LENGTH = 80;

/** Only embedded JPEG and WebP pictures are accepted from others. */
export function isPicture(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  );
}

/** Packs a list into the link itself, and checks what comes out of one. */
export class SharedListLink {
  private readonly baseUrl: string | undefined;
  private readonly maxUrlLength: number;

  constructor(
    baseUrl: string | undefined = globalThis.location?.href,
    maxUrlLength = MAX_URL_LENGTH,
  ) {
    this.baseUrl = baseUrl;
    this.maxUrlLength = maxUrlLength;
  }

  create(items: readonly unknown[]): string {
    const normalized = this.normalizeItems(items);
    if (!this.baseUrl) throw new Error('A base URL is required to create a shared list link.');

    const url = new URL(this.baseUrl);
    url.search = '';
    const payload = normalized.some((item) => item.picture)
      ? normalized.map(({ name, picture }) => (picture ? { name, picture } : name))
      : normalized.map((item) => item.name);
    url.hash = new URLSearchParams({ [PARAMETER]: JSON.stringify(payload) }).toString();
    if (url.href.length > this.maxUrlLength) {
      throw new RangeError('The shared list link exceeds the supported length.');
    }
    return url.href;
  }

  /** Returns null when the address carries no list. */
  read(url = this.baseUrl): SharedItem[] | null {
    if (!url) throw new Error('A URL is required to read a shared list link.');
    const source = new URL(url);
    const encodedItems = new URLSearchParams(source.hash.slice(1)).get(PARAMETER);
    if (encodedItems === null) return null;
    if (source.href.length > this.maxUrlLength) {
      throw new RangeError('The shared list link exceeds the supported length.');
    }

    let items: unknown;
    try {
      items = JSON.parse(encodedItems);
    } catch {
      throw new TypeError('The shared list link is malformed.');
    }
    return this.normalizeItems(items);
  }

  private normalizeItems(items: unknown): SharedItem[] {
    if (!Array.isArray(items) || !items.length) {
      throw new TypeError('The shared list must contain valid items.');
    }
    if (items.length > MAX_ITEMS) {
      throw new RangeError('The shared list has too many items.');
    }
    return items.map((item: unknown) => {
      if (typeof item === 'string') item = { name: item };
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new TypeError('The shared list must contain valid items.');
      }
      if (Object.keys(item).some((key) => key !== 'name' && key !== 'picture')) {
        throw new TypeError('The shared list contains unsupported item data.');
      }

      const { name, picture = null } = item as { name?: unknown; picture?: unknown };
      if (typeof name !== 'string' || !name.trim() || name.length > MAX_NAME_LENGTH) {
        throw new TypeError('The shared list must contain valid item names.');
      }
      if (picture !== null && !isPicture(picture)) {
        throw new TypeError('The shared list contains an invalid picture.');
      }
      return { name, picture };
    });
  }
}
