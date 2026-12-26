import { ShoppingItem } from '../domain/ShoppingItem';

export type SqlValue = number | string | Uint8Array | null;

/** The part of an sql.js database the repository needs. */
export interface SqlDatabase {
  run(sql: string, params?: SqlValue[]): unknown;
  exec(sql: string): { values: SqlValue[][] }[];
  export(): Uint8Array;
}

export interface ByteStorage {
  saveBytes(bytes: Uint8Array): Promise<void>;
}

const SELECT_ITEMS = 'SELECT id, name, picture, done FROM items';

/** The shopping list, stored with SQL and saved after every change. */
export class ItemRepository {
  private readonly db: SqlDatabase;
  private readonly storage: ByteStorage | null;
  private readonly onPersistError: ((error: unknown) => void) | null;

  constructor(
    db: SqlDatabase,
    storage: ByteStorage | null = null,
    onPersistError: ((error: unknown) => void) | null = null,
  ) {
    this.db = db;
    this.storage = storage;
    this.onPersistError = onPersistError;
  }

  initSchema(): void {
    this.db.run(
      'CREATE TABLE IF NOT EXISTS items(' +
        'id INTEGER PRIMARY KEY,' +
        'name TEXT NOT NULL,' +
        'picture TEXT,' +
        'done INTEGER NOT NULL DEFAULT 0' +
        ')',
    );
  }

  listAll(): ShoppingItem[] {
    return this.query(`${SELECT_ITEMS} ORDER BY done, id DESC`);
  }

  listUnboughtItems(): ShoppingItem[] {
    return this.query(`${SELECT_ITEMS} WHERE done = 0 ORDER BY id DESC`);
  }

  async add(name: string, picture: string | null = null): Promise<void> {
    await this.change('INSERT INTO items(name, picture) VALUES(?, ?)', [name, picture]);
  }

  async update(id: number, name: string, picture: string | null = null): Promise<void> {
    await this.change('UPDATE items SET name = ?, picture = ? WHERE id = ?', [name, picture, id]);
  }

  async toggleDone(id: number): Promise<void> {
    await this.change('UPDATE items SET done = 1 - done WHERE id = ?', [id]);
  }

  async remove(id: number): Promise<void> {
    await this.change('DELETE FROM items WHERE id = ?', [id]);
  }

  async clearAll(): Promise<void> {
    await this.change('DELETE FROM items');
  }

  private query(sql: string): ShoppingItem[] {
    const rows = this.db.exec(sql)[0]?.values ?? [];
    return rows.map(
      ([id, name, picture, done]) =>
        new ShoppingItem({
          id: id as number,
          name: name as string,
          picture: picture as string | null,
          done: done as number,
        }),
    );
  }

  private async change(sql: string, params?: SqlValue[]): Promise<void> {
    this.db.run(sql, params);
    if (!this.storage) return;
    try {
      await this.storage.saveBytes(this.db.export());
    } catch (error) {
      this.onPersistError?.(error);
    }
  }
}
