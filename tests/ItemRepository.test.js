import assert from 'node:assert/strict';
import { ItemRepository, ShoppingItem } from '../src/data/ItemRepository.js';

// Lightweight fake sql.js Database for unit testing repository logic without WASM
function createFakeDb() {
  const rows = [];
  let nextId = 1;
  return {
    run(sql, params = []) {
      if (sql.startsWith('INSERT')) {
        rows.push({ id: nextId++, name: params[0], picture: params[1] ?? null, done: 0 });
      } else if (sql.startsWith('UPDATE items SET name')) {
        const row = rows.find(r => r.id === params[2]);
        if (row) { row.name = params[0]; row.picture = params[1]; }
      } else if (sql.startsWith('UPDATE items SET done')) {
        const row = rows.find(r => r.id === params[0]);
        if (row) row.done = row.done ? 0 : 1;
      } else if (sql.startsWith('DELETE FROM items WHERE id')) {
        const idx = rows.findIndex(r => r.id === params[0]);
        if (idx >= 0) rows.splice(idx, 1);
      } else if (sql === 'DELETE FROM items') {
        rows.length = 0;
      }
    },
    exec(sql) {
      if (sql.includes('SELECT id, name, picture, done FROM items WHERE done = 0')) {
        return [{
          values: rows
            .filter(r => !r.done)
            .sort((a, b) => b.id - a.id)
            .map(r => [r.id, r.name, r.picture, r.done])
        }];
      }
      if (sql.includes('SELECT name FROM items WHERE done = 0')) {
        return [{ values: rows.filter(r => !r.done).map(r => [r.name]) }];
      }
      return [{
        values: [...rows]
          .sort((a, b) => Number(a.done) - Number(b.done) || b.id - a.id)
          .map(r => [r.id, r.name, r.picture, r.done])
      }];
    },
    export() {
      return new Uint8Array();
    },
  };
}

const savedSnapshots = [];
const fakeStorage = {
  async saveBytes(bytes) { savedSnapshots.push(bytes.length); },
};

const repo = new ItemRepository(createFakeDb(), fakeStorage);
await repo.add('Milk');
await repo.add('Eggs');

const items = repo.listAll();
assert.equal(items.length, 2);
assert.ok(items[0] instanceof ShoppingItem);

await repo.toggleDone(items[0].id);
assert.deepEqual(repo.listUnboughtNames(), ['Milk']);
assert.deepEqual(repo.listUnboughtItems().map(item => item.name), ['Milk']);
assert.equal(savedSnapshots.length, 3);
console.log('ItemRepository tests passed.');
