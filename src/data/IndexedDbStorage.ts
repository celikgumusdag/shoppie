import { newId } from '../ids';

/** Another tab has saved something this one doesn't have. */
export class StaleError extends Error {}

/** Keeps the bytes of the SQLite database file in IndexedDB. */
export class IndexedDbStorage {
  private readonly dbName: string;
  private readonly storeName: string;
  private readonly key: string;
  private db: IDBDatabase | null = null;
  /** The saves this tab knows about. Any other one was made by another tab. */
  private readonly known = new Set<string | undefined>();

  // The defaults are where existing lists live; changing them would lose data.
  constructor({ dbName = 'shopping-list', storeName = 'files', key = 'db' } = {}) {
    this.dbName = dbName;
    this.storeName = storeName;
    this.key = key;
  }

  async loadBytes(): Promise<Uint8Array | null> {
    this.known.add(await this.read<string>(this.revisionKey));
    return (await this.read<Uint8Array>(this.key)) ?? null;
  }

  /** Another tab saved after this one loaded, so this tab would overwrite its work. */
  async changedElsewhere(): Promise<boolean> {
    return !this.known.has(await this.read<string>(this.revisionKey));
  }

  /** Rejects with StaleError instead of overwriting what another tab saved. */
  async saveBytes(bytes: Uint8Array): Promise<void> {
    const db = await this.open();
    const revision = newId();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readwrite');
      const store = tx.objectStore(this.storeName);
      const latest = store.get(this.revisionKey);
      latest.onsuccess = () => {
        if (!this.known.has(latest.result)) {
          reject(new StaleError());
          return;
        }
        this.known.add(revision);
        store.put(bytes, this.key);
        store.put(revision, this.revisionKey);
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
      tx.onerror = () => reject(tx.error);
    });
  }

  private get revisionKey(): string {
    return `${this.key}-revision`;
  }

  private async read<T>(key: string): Promise<T | undefined> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const request = db
        .transaction(this.storeName, 'readonly')
        .objectStore(this.storeName)
        .get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  private async open(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    this.db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(this.dbName, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(this.storeName)) {
          request.result.createObjectStore(this.storeName);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return this.db;
  }
}
