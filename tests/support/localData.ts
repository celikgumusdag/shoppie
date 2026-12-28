import initSqlJs from 'sql.js';
import { DeviceStore } from '../../src/data/DeviceStore';
import { ItemRepository } from '../../src/data/ItemRepository';
import { ListRepository } from '../../src/data/ListRepository';
import { LocalDatabase } from '../../src/data/LocalDatabase';
import { SyncStore } from '../../src/data/SyncStore';

const SQL = await initSqlJs();

/** One phone's database: real SQLite, without the browser storage around it. */
export function openPhone(prepare = '') {
  const sqlite = new SQL.Database();
  if (prepare) sqlite.run(prepare);
  let saves = 0;
  const db = new LocalDatabase(sqlite, {
    saveBytes: async () => {
      saves++;
    },
  });
  return {
    lists: new ListRepository(db),
    items: new ItemRepository(db),
    sync: new SyncStore(db),
    device: new DeviceStore(db),
    saves: () => saves,
    /** Everything in the saved file, also what is no longer in use. */
    file: () => Buffer.from(sqlite.export()).toString('latin1'),
  };
}
