import { foldName } from '../media/foldName';

export type SqlValue = number | string | Uint8Array | null;

/** The part of an sql.js database that is used here. */
export interface SqlDatabase {
  run(sql: string, params?: SqlValue[]): unknown;
  exec(sql: string, params?: SqlValue[]): { values: SqlValue[][] }[];
  export(): Uint8Array;
}

export interface ByteStorage {
  saveBytes(bytes: Uint8Array): Promise<void>;
}

/** Columns that lists from before version 1.2 don't have yet. */
const ADDED_ITEM_COLUMNS = {
  list_id: 'INTEGER NOT NULL DEFAULT 1',
  // The item's ID on every phone that shares the list
  uid: 'TEXT',
  created: 'INTEGER NOT NULL DEFAULT 0',
  // What still has to be sent, see SyncStore
  pending: 'INTEGER NOT NULL DEFAULT 0',
  edits: 'INTEGER NOT NULL DEFAULT 0',
  deleted: 'INTEGER NOT NULL DEFAULT 0',
};

/** The SQLite database with all lists, saved as a whole after every change. */
export class LocalDatabase {
  private readonly db: SqlDatabase;
  private readonly storage: ByteStorage | null;
  private readonly onSaveError: (error: unknown) => void;

  constructor(
    db: SqlDatabase,
    storage: ByteStorage | null = null,
    onSaveError: (error: unknown) => void = () => {},
  ) {
    this.db = db;
    this.storage = storage;
    this.onSaveError = onSaveError;
    this.migrate();
  }

  rows(sql: string, params: SqlValue[] = []): SqlValue[][] {
    return this.db.exec(sql, params)[0]?.values ?? [];
  }

  run(sql: string, params: SqlValue[] = []): void {
    this.db.run(sql, params);
  }

  /** Runs statements together, all or none. Return false if nothing needs saving. */
  async change(work: () => unknown): Promise<void> {
    let result: unknown;
    // Overwrites deleted pictures instead of leaving them in the file. Saving resets it.
    this.db.run('PRAGMA secure_delete = ON');
    this.db.run('BEGIN');
    try {
      result = work();
      this.db.run('COMMIT');
    } catch (error) {
      this.db.run('ROLLBACK');
      throw error;
    }
    if (result === false || !this.storage) return;
    try {
      await this.storage.saveBytes(this.db.export());
    } catch (error) {
      this.onSaveError(error);
    }
  }

  private migrate(): void {
    this.db.run(
      'CREATE TABLE IF NOT EXISTS items(' +
        'id INTEGER PRIMARY KEY,' +
        'name TEXT NOT NULL,' +
        'picture TEXT,' +
        'done INTEGER NOT NULL DEFAULT 0' +
        ')',
    );
    const existing = this.rows('PRAGMA table_info(items)').map((column) => column[1]);
    for (const [name, type] of Object.entries(ADDED_ITEM_COLUMNS)) {
      if (existing.includes(name)) continue;
      this.db.run(`ALTER TABLE items ADD COLUMN ${name} ${type}`);
      // Keeps the old order, which followed the ID.
      if (name === 'created') this.db.run('UPDATE items SET created = id');
    }
    this.db.run(
      'CREATE TABLE IF NOT EXISTS lists(' +
        'id INTEGER PRIMARY KEY AUTOINCREMENT,' +
        "name TEXT NOT NULL DEFAULT ''," +
        'remote_id TEXT UNIQUE,' +
        'version INTEGER NOT NULL DEFAULT 0,' +
        'renamed INTEGER NOT NULL DEFAULT 0' +
        ')',
    );
    const listColumns = this.rows('PRAGMA table_info(lists)').map((column) => column[1]);
    if (!listColumns.includes('position')) {
      this.db.run('ALTER TABLE lists ADD COLUMN position INTEGER NOT NULL DEFAULT 0');
    }
    if (!this.rows('SELECT id FROM lists LIMIT 1').length) {
      this.db.run('INSERT INTO lists(id) VALUES(1)');
    }
    if (!this.rows("SELECT name FROM sqlite_master WHERE name = 'names'").length) {
      // See NameStore. The items that are there already are the first names.
      this.db.run(
        'CREATE TABLE names(' +
          'key TEXT PRIMARY KEY,' +
          'name TEXT NOT NULL,' +
          'uses INTEGER NOT NULL DEFAULT 1,' +
          'used INTEGER NOT NULL' +
          ')',
      );
      for (const [name = '', created = 0] of this.rows(
        'SELECT name, created FROM items WHERE deleted = 0',
      )) {
        this.db.run('INSERT OR IGNORE INTO names(key, name, used) VALUES(?, ?, ?)', [
          foldName(String(name)),
          name,
          created,
        ]);
      }
    }
  }
}
