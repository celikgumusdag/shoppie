import { foldName } from '../media/foldName';
import type { LocalDatabase } from './LocalDatabase';

const MAX_NAMES = 300;

/**
 * The names of items added on this phone, to suggest them again. Items themselves are
 * gone once they are deleted. This stays on the phone: sharing a list never sends it.
 */
export class NameStore {
  private readonly db: LocalDatabase;

  constructor(db: LocalDatabase) {
    this.db = db;
  }

  /** The most used first. */
  all(): string[] {
    return this.db
      .rows('SELECT name FROM names ORDER BY uses DESC, used DESC')
      .map(([name]) => name as string);
  }

  /** Call inside a change to the database, like the other way to write here. */
  remember(name: string): void {
    const key = foldName(name);
    if (!key) return;
    this.db.run(
      'INSERT INTO names(key, name, used) VALUES(?, ?, ?) ' +
        'ON CONFLICT(key) DO UPDATE SET name = excluded.name, uses = uses + 1, used = excluded.used',
      [key, name, Date.now()],
    );
    this.db.run(
      'DELETE FROM names WHERE key NOT IN (SELECT key FROM names ORDER BY used DESC, rowid DESC LIMIT ?)',
      [MAX_NAMES],
    );
  }

  /** A corrected name takes the place of the wrong one, unless that was used more often. */
  replace(before: string, after: string): void {
    const key = foldName(before);
    if (key === foldName(after)) {
      this.db.run('UPDATE names SET name = ? WHERE key = ?', [after, key]);
      return;
    }
    this.db.run('DELETE FROM names WHERE key = ? AND uses = 1', [key]);
    this.remember(after);
  }
}
