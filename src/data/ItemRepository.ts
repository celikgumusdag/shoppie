import { ShoppingItem } from '../domain/ShoppingItem';
import { newId } from '../ids';
import type { LocalDatabase, SqlValue } from './LocalDatabase';
import { NameStore } from './NameStore';
import { ALL_PENDING, PENDING } from './SyncStore';

const SELECT_ITEMS = 'SELECT id, name, picture, done FROM items WHERE list_id = ? AND deleted = 0';

/** The items of every list. Changes also note what a shared list still has to send. */
export class ItemRepository {
  /** What was added on this phone before. */
  readonly names: NameStore;
  private readonly db: LocalDatabase;

  constructor(db: LocalDatabase) {
    this.db = db;
    this.names = new NameStore(db);
  }

  listAll(listId: number): ShoppingItem[] {
    return this.query(`${SELECT_ITEMS} ORDER BY done, created DESC, id DESC`, listId);
  }

  listUnboughtItems(listId: number): ShoppingItem[] {
    return this.query(`${SELECT_ITEMS} AND done = 0 ORDER BY created DESC, id DESC`, listId);
  }

  async add(listId: number, name: string, picture: string | null = null): Promise<void> {
    await this.db.change(() => {
      this.db.run(
        'INSERT INTO items(list_id, name, picture, uid, created, pending) VALUES(?, ?, ?, ?, ?, ?)',
        [listId, name, picture, newId(), Date.now(), ALL_PENDING],
      );
      this.names.remember(name);
    });
  }

  /** Returns false when the item is gone, for example deleted by somebody else. */
  async update(id: number, name: string, picture: string | null = null): Promise<boolean> {
    const [before] = this.db.rows('SELECT name, picture FROM items WHERE id = ? AND deleted = 0', [
      id,
    ]);
    if (!before) return false;
    const pending =
      (before[0] === name ? 0 : PENDING.name) | (before[1] === picture ? 0 : PENDING.picture);
    await this.db.change(() => {
      this.db.run(
        'UPDATE items SET name = ?, picture = ?, pending = pending | ?, edits = edits + 1 WHERE id = ?',
        [name, picture, pending, id],
      );
      if (before[0] !== name) this.names.replace(before[0] as string, name);
    });
    return true;
  }

  async toggleDone(id: number): Promise<void> {
    await this.db.change(() =>
      this.db.run(
        'UPDATE items SET done = 1 - done, pending = pending | ?, edits = edits + 1 WHERE id = ?',
        [PENDING.done, id],
      ),
    );
  }

  async remove(id: number): Promise<void> {
    await this.db.change(() => this.removeWhere('id = ?', id));
  }

  async clearAll(listId: number): Promise<void> {
    await this.db.change(() => this.removeWhere('list_id = ?', listId));
  }

  /** On a shared list an item stays behind, hidden, until the others know it is gone. */
  private removeWhere(condition: string, value: number): void {
    const shared = 'list_id IN (SELECT id FROM lists WHERE remote_id IS NOT NULL)';
    this.db.run(
      'UPDATE items SET deleted = 1, picture = NULL, edits = edits + 1 ' +
        `WHERE ${condition} AND ${shared}`,
      [value],
    );
    this.db.run(`DELETE FROM items WHERE ${condition} AND NOT ${shared}`, [value]);
  }

  private query(sql: string, listId: number): ShoppingItem[] {
    return this.db.rows(sql, [listId]).map(
      ([id, name, picture, done]: SqlValue[]) =>
        new ShoppingItem({
          id: id as number,
          name: name as string,
          picture: picture as string | null,
          done: done as number,
        }),
    );
  }
}
