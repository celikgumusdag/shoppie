import type { ShoppingList } from '../domain/ShoppingList';
import { newId } from '../ids';
import type { LocalDatabase } from './LocalDatabase';
import { ALL_PENDING } from './SyncStore';

const SELECT_LISTS =
  'SELECT id, name, remote_id, ' +
  '(SELECT COUNT(*) FROM items WHERE list_id = lists.id AND done = 0 AND deleted = 0) FROM lists';

/** The lists on this device. There is always at least one. */
export class ListRepository {
  private readonly db: LocalDatabase;

  constructor(db: LocalDatabase) {
    this.db = db;
  }

  all(): ShoppingList[] {
    return this.query(`${SELECT_LISTS} ORDER BY position, id`);
  }

  get(id: number): ShoppingList | null {
    return this.query(`${SELECT_LISTS} WHERE id = ?`, id)[0] ?? null;
  }

  findShared(remoteId: string): ShoppingList | null {
    return this.query(`${SELECT_LISTS} WHERE remote_id = ?`, remoteId)[0] ?? null;
  }

  async create(name: string, remoteId: string | null = null): Promise<number> {
    let id = 0;
    await this.db.change(() => {
      this.db.run(
        'INSERT INTO lists(name, remote_id, position) ' +
          'VALUES(?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM lists))',
        [name, remoteId],
      );
      id = this.db.rows('SELECT last_insert_rowid()')[0]?.[0] as number;
      // Somebody who only came to join a list doesn't need an empty one next to it.
      if (remoteId) {
        this.db.run(
          "DELETE FROM lists WHERE name = '' AND remote_id IS NULL AND " +
            'NOT EXISTS (SELECT 1 FROM items WHERE list_id = lists.id)',
        );
      }
    });
    return id;
  }

  /** Remembers that somebody else sent this list. */
  async markJoined(id: number): Promise<void> {
    await this.db.change(() => this.db.run('UPDATE lists SET joined = 1 WHERE id = ?', [id]));
  }

  isOwn(id: number): boolean {
    return this.db.rows('SELECT 1 FROM lists WHERE id = ? AND joined = 0', [id]).length > 0;
  }

  /** The order of the tabs, which everyone chooses on their own phone. */
  async reorder(ids: number[]): Promise<void> {
    await this.db.change(() => {
      for (const [position, id] of ids.entries()) {
        this.db.run('UPDATE lists SET position = ? WHERE id = ?', [position, id]);
      }
    });
  }

  async rename(id: number, name: string): Promise<void> {
    await this.db.change(() =>
      this.db.run('UPDATE lists SET name = ?, renamed = 1 WHERE id = ?', [name, id]),
    );
  }

  /** Removes a list from this device. Others who share it keep theirs. */
  async remove(id: number): Promise<void> {
    await this.db.change(() => {
      this.db.run('DELETE FROM items WHERE list_id = ?', [id]);
      this.db.run('DELETE FROM lists WHERE id = ?', [id]);
      if (!this.db.rows('SELECT id FROM lists LIMIT 1').length) {
        this.db.run('INSERT INTO lists DEFAULT VALUES');
      }
    });
  }

  /** Links a list to its copy in the database; everything in it is waiting to be sent. */
  async connect(id: number, remoteId: string, name: string): Promise<void> {
    await this.db.change(() => {
      // It may have been renamed while the database was answering.
      this.db.run(
        'UPDATE lists SET remote_id = ?, version = 0, renamed = (name <> ?) WHERE id = ?',
        [remoteId, name, id],
      );
      this.db.run('DELETE FROM items WHERE list_id = ? AND deleted = 1', [id]);
      const items = this.db.rows('SELECT id, uid FROM items WHERE list_id = ?', [id]);
      for (const [item, uid] of items) {
        this.db.run('UPDATE items SET uid = ?, pending = ? WHERE id = ?', [
          (uid as string | null) ?? newId(),
          ALL_PENDING,
          item as number,
        ]);
      }
    });
  }

  private query(sql: string, ...params: (string | number)[]): ShoppingList[] {
    return this.db.rows(sql, params).map(([id, name, remoteId, remaining]) => ({
      id: id as number,
      name: name as string,
      remoteId: remoteId as string | null,
      remaining: remaining as number,
    }));
  }
}
