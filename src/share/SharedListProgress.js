const STORAGE_PREFIX = 'shoppie-shared-progress:';

export class SharedListProgress {
  constructor(storage = null) {
    this.storage = storage;
  }

  load(url, names) {
    const saved = this.#storage().getItem(this.#key(url));
    if (saved === null) return names.map(name => ({ name, done: false }));

    let statuses;
    try {
      statuses = JSON.parse(saved);
    } catch {
      throw new TypeError('Saved shared-list progress is malformed.');
    }
    if (
      !Array.isArray(statuses) ||
      statuses.length !== names.length ||
      statuses.some(status => typeof status !== 'boolean')
    ) {
      throw new TypeError('Saved shared-list progress does not match the shared list.');
    }
    return names.map((name, index) => ({ name, done: statuses[index] }));
  }

  save(url, items) {
    if (!Array.isArray(items) || items.some(item => typeof item.done !== 'boolean')) {
      throw new TypeError('Shared-list progress must contain boolean bought states.');
    }
    this.#storage().setItem(this.#key(url), JSON.stringify(items.map(item => item.done)));
  }

  #storage() {
    const storage = this.storage ?? globalThis.localStorage;
    if (!storage) throw new Error('Browser storage is unavailable.');
    return storage;
  }

  #key(url) {
    const source = new URL(url);
    return `${STORAGE_PREFIX}${source.origin}${source.pathname}${source.hash}`;
  }
}
