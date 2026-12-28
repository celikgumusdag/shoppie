import { newId } from '../ids';
import type { ItemChange, ListUpdate } from '../share/LiveLists';
import type { LocalDatabase } from './LocalDatabase';

/** The database takes at most 50 changes at a time. */
const GROUP = 40;

/**
 * Which lists Safari and the app on the home screen have in common. They travel as
 * the items of one more live list, whose ID and key only this device knows.
 */
export class DeviceStore {
  private readonly db: LocalDatabase;

  constructor(db: LocalDatabase) {
    this.db = db;
    this.db.run(
      'CREATE TABLE IF NOT EXISTS device(remote_id TEXT NOT NULL, version INTEGER NOT NULL)',
    );
    // here: the list has been on this side, so when it is missing it was removed
    this.db.run(
      'CREATE TABLE IF NOT EXISTS device_lists(' +
        'uid TEXT PRIMARY KEY, remote_id TEXT NOT NULL, here INTEGER NOT NULL)',
    );
  }

  state(): { remoteId: string; version: number } | null {
    const [row] = this.db.rows('SELECT remote_id, version FROM device');
    return row ? { remoteId: row[0] as string, version: row[1] as number } : null;
  }

  async connect(remoteId: string): Promise<void> {
    await this.db.change(() => {
      this.db.run('DELETE FROM device');
      this.db.run('DELETE FROM device_lists');
      this.db.run('INSERT INTO device VALUES(?, 0)', [remoteId]);
    });
  }

  /** The database has forgotten everything, so all lists here have to be sent again. */
  async startOver(): Promise<void> {
    await this.db.change(() => {
      this.db.run('UPDATE device SET version = 0');
      this.db.run('DELETE FROM device_lists WHERE here = 1');
    });
  }

  /** Lists that were added to or removed from this side. */
  outgoing(): ItemChange[] {
    const added = this.db.rows(
      'SELECT remote_id, position FROM lists WHERE remote_id IS NOT NULL AND ' +
        'remote_id NOT IN (SELECT remote_id FROM device_lists) ORDER BY position, id LIMIT ?',
      [GROUP],
    );
    if (added.length) {
      return added.map(([remoteId, position]) => ({
        id: newId(),
        name: remoteId as string,
        created: position as number,
        done: false,
      }));
    }
    return this.db
      .rows(
        'SELECT uid FROM device_lists WHERE here = 1 AND remote_id NOT IN ' +
          '(SELECT remote_id FROM lists WHERE remote_id IS NOT NULL) LIMIT ?',
        [GROUP],
      )
      .map(([uid]) => ({ id: uid as string, deleted: true }));
  }

  /** Files an answer. Returns the lists that were removed on the other side. */
  async receive(sent: ItemChange[], update: ListUpdate): Promise<string[]> {
    const removed: string[] = [];
    await this.db.change(() => {
      const before = this.state()?.version;
      for (const { id, name, deleted } of sent) {
        if (deleted) this.db.run('DELETE FROM device_lists WHERE uid = ?', [id]);
        else this.db.run('INSERT INTO device_lists VALUES(?, ?, 1)', [id, name ?? '']);
      }
      for (const { id, name, deleted } of update.items) {
        if (!deleted) {
          this.db.run('INSERT OR IGNORE INTO device_lists VALUES(?, ?, 0)', [id, name ?? '']);
          continue;
        }
        const [row] = this.db.rows('SELECT remote_id FROM device_lists WHERE uid = ?', [id]);
        if (!row) continue;
        this.db.run('DELETE FROM device_lists WHERE uid = ?', [id]);
        // Both sides may have added the same list; it goes when the last of the two does.
        const rest = this.db.rows('SELECT 1 FROM device_lists WHERE remote_id = ?', [
          row[0] as string,
        ]);
        if (!rest.length) removed.push(row[0] as string);
      }
      this.db.run('UPDATE device SET version = ?', [update.version]);
      return sent.length > 0 || update.items.length > 0 || before !== update.version;
    });
    return removed;
  }

  /** Lists from the other side that still have to be fetched. */
  missing(): string[] {
    return this.db
      .rows('SELECT DISTINCT remote_id FROM device_lists WHERE here = 0')
      .map(([remoteId]) => remoteId as string);
  }

  async arrived(remoteId: string): Promise<void> {
    await this.db.change(() =>
      this.db.run('UPDATE device_lists SET here = 1 WHERE remote_id = ?', [remoteId]),
    );
  }
}
