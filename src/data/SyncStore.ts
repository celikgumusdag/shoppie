import type { ItemChange, ListUpdate } from '../share/LiveLists';
import type { LocalDatabase } from './LocalDatabase';

/** Bits in `items.pending`: which parts of an item others don't have yet. */
export const PENDING = { name: 1, picture: 2, done: 4, position: 8 } as const;
export const ALL_PENDING = PENDING.name | PENDING.picture | PENDING.done | PENDING.position;

const WAITING = '(pending <> 0 OR deleted = 1)';

export interface Outgoing {
  change: ItemChange;
  /** The item's edit count when it was read, to notice later edits. */
  edits: number;
}

/** What a shared list still has to send, and what came in from the others. */
export class SyncStore {
  private readonly db: LocalDatabase;

  constructor(db: LocalDatabase) {
    this.db = db;
  }

  /** The last change this device has seen, and a new name if it has to be sent. */
  state(listId: number): { version: number; newName: string | null } {
    const [row] = this.db.rows('SELECT version, renamed, name FROM lists WHERE id = ?', [listId]);
    return { version: (row?.[0] as number) ?? 0, newName: row?.[1] ? (row[2] as string) : null };
  }

  isWaiting(listId: number): boolean {
    const items = `SELECT 1 FROM items WHERE list_id = ? AND ${WAITING} LIMIT 1`;
    return Boolean(this.state(listId).newName !== null || this.db.rows(items, [listId]).length);
  }

  outgoing(listId: number, limit: number): Outgoing[] {
    return this.db
      .rows(
        'SELECT uid, name, picture, done, created, pending, deleted, edits FROM items ' +
          `WHERE list_id = ? AND ${WAITING} ORDER BY created, id LIMIT ?`,
        [listId, limit],
      )
      .map((row) => {
        const [id, name, picture, done, created, pending, deleted, edits] = row as [
          string,
          string,
          string | null,
          number,
          number,
          number,
          number,
          number,
        ];
        const change: ItemChange = { id };
        if (deleted) change.deleted = true;
        else {
          if (pending & PENDING.name) Object.assign(change, { name, created });
          if (pending & PENDING.picture) change.picture = picture;
          if (pending & PENDING.done) change.done = Boolean(done);
          if (pending & PENDING.position) change.position = created;
        }
        return { change, edits };
      });
  }

  /** Files an answer. Returns whether the screen has to be redrawn. */
  async receive(
    listId: number,
    sent: { items: Outgoing[]; name: string | null },
    update: ListUpdate,
  ): Promise<boolean> {
    let redraw = false;
    await this.db.change(() => {
      const before = this.state(listId);
      for (const { change, edits } of sent.items) this.acknowledge(change, edits);
      if (sent.name !== null) {
        this.db.run('UPDATE lists SET renamed = 0 WHERE id = ? AND name = ?', [listId, sent.name]);
      }

      let complete = true;
      for (const item of update.items) {
        const result = this.apply(listId, item);
        if (result === 'waiting') complete = false;
        if (result === 'changed') redraw = true;
      }
      const [list] = this.db.rows('SELECT name, renamed FROM lists WHERE id = ?', [listId]);
      if (list && !list[1] && list[0] !== update.name) {
        this.db.run('UPDATE lists SET name = ? WHERE id = ?', [update.name, listId]);
        redraw = true;
      }
      // An item with newer edits of our own was skipped: ask for it again next time.
      if (complete) {
        this.db.run('UPDATE lists SET version = ? WHERE id = ?', [update.version, listId]);
      }
      return (
        redraw || sent.items.length > 0 || sent.name !== null || before.version !== update.version
      );
    });
    return redraw;
  }

  private acknowledge(change: ItemChange, edits: number): void {
    const sql = change.deleted
      ? 'DELETE FROM items WHERE uid = ? AND deleted = 1 AND edits = ?'
      : 'UPDATE items SET pending = 0 WHERE uid = ? AND edits = ?';
    this.db.run(sql, [change.id, edits]);
  }

  private apply(listId: number, item: ItemChange): 'waiting' | 'changed' | 'same' {
    const [row] = this.db.rows(
      `SELECT id, name, picture, done, ${WAITING}, created FROM items WHERE list_id = ? AND uid = ?`,
      [listId, item.id],
    );
    if (row?.[4]) return 'waiting';
    if (item.deleted) {
      if (!row) return 'same';
      this.db.run('DELETE FROM items WHERE id = ?', [row[0] as number]);
      return 'changed';
    }

    const name = item.name ?? '';
    const done = item.done ? 1 : 0;
    if (!row) {
      this.db.run(
        'INSERT INTO items(list_id, uid, name, picture, done, created) VALUES(?, ?, ?, ?, ?, ?)',
        [listId, item.id, name, item.picture ?? null, done, item.created ?? 0],
      );
      return 'changed';
    }
    // Without a picture in the message, the one that is here is still right.
    const picture = item.picture === undefined ? (row[2] as string | null) : item.picture;
    const created = item.created ?? (row[5] as number);
    if (row[1] === name && row[2] === picture && row[3] === done && row[5] === created) {
      return 'same';
    }
    this.db.run('UPDATE items SET name = ?, picture = ?, done = ?, created = ? WHERE id = ?', [
      name,
      picture,
      done,
      created,
      row[0] as number,
    ]);
    return 'changed';
  }
}
