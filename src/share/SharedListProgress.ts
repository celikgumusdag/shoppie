import type { ListItem } from '../domain/ShoppingItem';

const STORAGE_PREFIX = 'shoppie-shared-progress:';

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Which items of a shared list this device has marked as bought. */
export class SharedListProgress {
  private readonly injected: KeyValueStorage | null;

  constructor(storage: KeyValueStorage | null = null) {
    this.injected = storage;
  }

  load(url: string, names: string[]): { name: string; done: boolean }[] {
    const saved = this.storage().getItem(this.key(url));
    if (saved === null) return names.map((name) => ({ name, done: false }));

    let statuses: unknown;
    try {
      statuses = JSON.parse(saved);
    } catch {
      throw new TypeError('Saved shared-list progress is malformed.');
    }
    if (
      !Array.isArray(statuses) ||
      statuses.length !== names.length ||
      statuses.some((status) => typeof status !== 'boolean')
    ) {
      throw new TypeError('Saved shared-list progress does not match the shared list.');
    }
    return names.map((name, index) => ({ name, done: statuses[index] as boolean }));
  }

  save(url: string, items: readonly (Pick<ListItem, 'done'> & Partial<ListItem>)[]): void {
    if (!Array.isArray(items) || items.some((item) => typeof item.done !== 'boolean')) {
      throw new TypeError('Shared-list progress must contain boolean bought states.');
    }
    this.storage().setItem(this.key(url), JSON.stringify(items.map((item) => item.done)));
  }

  // Looked up on use: merely touching localStorage can throw in private modes.
  private storage(): KeyValueStorage {
    const storage = this.injected ?? globalThis.localStorage;
    if (!storage) throw new Error('Browser storage is unavailable.');
    return storage;
  }

  private key(url: string): string {
    const source = new URL(url);
    return `${STORAGE_PREFIX}${source.origin}${source.pathname}${source.hash}`;
  }
}
