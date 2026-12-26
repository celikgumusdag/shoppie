import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { IndexedDbStorage } from './IndexedDbStorage';
import { ItemRepository } from './ItemRepository';

/** Loads SQLite and the saved list. Shared-list pages never need to call this. */
export async function openRepository(onPersistError: () => void): Promise<ItemRepository> {
  const { default: initSqlJs } = await import('sql.js');
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const storage = new IndexedDbStorage();
  const db = new SQL.Database(await storage.loadBytes());
  const repository = new ItemRepository(db, storage, onPersistError);
  repository.initSchema();
  return repository;
}
