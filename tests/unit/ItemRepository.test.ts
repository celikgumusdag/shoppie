import assert from 'node:assert/strict';
import { test } from 'vitest';
import { ItemRepository, type SqlDatabase, type SqlValue } from '../../src/data/ItemRepository';
import { ShoppingItem } from '../../src/domain/ShoppingItem';

// Lightweight fake sql.js Database for unit testing repository logic without WASM
function createFakeDb(): SqlDatabase {
  const rows: { id: number; name: string; picture: string | null; done: number }[] = [];
  let nextId = 1;
  return {
    run(sql: string, params: SqlValue[] = []) {
      if (sql.startsWith('INSERT')) {
        rows.push({
          id: nextId++,
          name: params[0] as string,
          picture: (params[1] as string) ?? null,
          done: 0,
        });
      } else if (sql.startsWith('UPDATE items SET name')) {
        const row = rows.find((r) => r.id === params[2]);
        if (row) {
          row.name = params[0] as string;
          row.picture = params[1] as string;
        }
      } else if (sql.startsWith('UPDATE items SET done')) {
        const row = rows.find((r) => r.id === params[0]);
        if (row) row.done = row.done ? 0 : 1;
      } else if (sql.startsWith('DELETE FROM items WHERE id')) {
        const idx = rows.findIndex((r) => r.id === params[0]);
        if (idx >= 0) rows.splice(idx, 1);
      } else if (sql === 'DELETE FROM items') {
        rows.length = 0;
      }
    },
    exec(sql: string) {
      if (sql.includes('SELECT id, name, picture, done FROM items WHERE done = 0')) {
        return [
          {
            values: rows
              .filter((r) => !r.done)
              .sort((a, b) => b.id - a.id)
              .map((r) => [r.id, r.name, r.picture, r.done]),
          },
        ];
      }
      return [
        {
          values: [...rows]
            .sort((a, b) => Number(a.done) - Number(b.done) || b.id - a.id)
            .map((r) => [r.id, r.name, r.picture, r.done]),
        },
      ];
    },
    export() {
      return new Uint8Array();
    },
  };
}

const savedSnapshots: number[] = [];
const fakeStorage = {
  async saveBytes(bytes: Uint8Array) {
    savedSnapshots.push(bytes.length);
  },
};

test('stores items and saves after every change', async () => {
  const repo = new ItemRepository(createFakeDb(), fakeStorage);
  await repo.add('Milk');
  await repo.add('Eggs');

  const items = repo.listAll();
  assert.equal(items.length, 2);
  assert.ok(items[0] instanceof ShoppingItem);

  await repo.toggleDone(items[0]?.id as number);
  assert.deepEqual(
    repo.listUnboughtItems().map((item) => item.name),
    ['Milk'],
  );
  assert.equal(savedSnapshots.length, 3);
});
