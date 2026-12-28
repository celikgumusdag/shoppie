import { ShoppingItem } from '../domain/ShoppingItem';
import { newId } from '../ids';
import type { LocalDatabase, SqlValue } from './LocalDatabase';
import { NameStore } from './NameStore';
import { ALL_PENDING, PENDING } from './SyncStore';

const SELECT_ITEMS = 'SELECT id, name, picture, done FROM items WHERE list_id = ? AND deleted = 0';
/** `created` starts as the time, and moving an item changes it. Everyone sees the same order. */
const NEWEST_FIRST = 'created DESC, uid DESC, id DESC';

/** Room between two items, so that others fit in between later. */
const GAP = 1000;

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
    return this.query(`${SELECT_ITEMS} ORDER BY done, ${NEWEST_FIRST}`, listId);
  }

  listUnboughtItems(listId: number): ShoppingItem[] {
    return this.query(`${SELECT_ITEMS} AND done = 0 ORDER BY ${NEWEST_FIRST}`, listId);
  }

  async add(listId: number, name: string, picture: string | null = null): Promise<void> {
    await this.db.change(() => {
      const [top] = this.db.rows('SELECT MAX(created) FROM items WHERE list_id = ?', [listId]);
      const created = Math.max(Date.now(), ((top?.[0] as number | null) ?? 0) + 1);
      this.db.run(
        'INSERT INTO items(list_id, name, picture, uid, created, pending) VALUES(?, ?, ?, ?, ?, ?)',
        [listId, name, picture, newId(), created, ALL_PENDING],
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

  /** Puts an item between two others. Null: there is none on that side. */
  async move(id: number, above: number | null, below: number | null): Promise<void> {
    await this.db.change(() => {
      const [item] = this.db.rows('SELECT list_id FROM items WHERE id = ? AND deleted = 0', [id]);
      const upper = this.createdOf(above);
      const lower = this.createdOf(below);
      if (!item || (upper === null && lower === null)) return false;
      if (upper === null) this.place(id, Math.max(Date.now(), (lower as number) + 1));
      else if (lower === null) this.place(id, upper - GAP);
      else if (upper - lower > 1) this.place(id, Math.floor((upper + lower) / 2));
      else this.spread(item[0] as number, id, above as number);
      return true;
    });
  }

  private createdOf(id: number | null): number | null {
    const [row] = this.db.rows('SELECT created FROM items WHERE id = ? AND deleted = 0', [id]);
    return (row?.[0] as number | undefined) ?? null;
  }

  private place(id: number, created: number): void {
    this.db.run(
      'UPDATE items SET created = ?, pending = pending | ?, edits = edits + 1 WHERE id = ?',
      [created, PENDING.position, id],
    );
  }

  /** For when there is no room left between two items: gives the whole list new places. */
  private spread(listId: number, id: number, above: number): void {
    const rows = this.db.rows(
      `SELECT id, created FROM items WHERE list_id = ? AND deleted = 0 AND id <> ? ORDER BY ${NEWEST_FIRST}`,
      [listId, id],
    );
    const top = rows[0]?.[1] as number;
    const order = rows.map(([each]) => each as number);
    order.splice(order.indexOf(above) + 1, 0, id);
    for (const [place, each] of order.entries()) this.place(each, top - place * GAP);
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
