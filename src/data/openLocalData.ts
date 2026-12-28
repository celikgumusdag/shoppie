import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { DeviceStore } from './DeviceStore';
import { IndexedDbStorage } from './IndexedDbStorage';
import { ItemRepository } from './ItemRepository';
import { ListRepository } from './ListRepository';
import { LocalDatabase } from './LocalDatabase';
import { SyncStore } from './SyncStore';

export interface LocalData {
  lists: ListRepository;
  items: ItemRepository;
  sync: SyncStore;
  device: DeviceStore;
  storage: IndexedDbStorage;
}

/** Loads SQLite and the saved lists. Read-only snapshots never need to call this. */
export async function openLocalData(onSaveError: (error: unknown) => void): Promise<LocalData> {
  const { default: initSqlJs } = await import('sql.js');
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const storage = new IndexedDbStorage();
  const db = new LocalDatabase(new SQL.Database(await storage.loadBytes()), storage, onSaveError);
  return {
    lists: new ListRepository(db),
    items: new ItemRepository(db),
    sync: new SyncStore(db),
    device: new DeviceStore(db),
    storage,
  };
}
