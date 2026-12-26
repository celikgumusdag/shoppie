import assert from 'node:assert/strict';
import { test } from 'vitest';
import { SharedListProgress } from '../../src/share/SharedListProgress';

test('remembers bought items per link', () => {
  function createStorage() {
    const values = new Map<string, string>();
    return {
      getItem(key: string) {
        return values.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        values.set(key, value);
      },
    };
  }

  const storage = createStorage();
  const progress = new SharedListProgress(storage);
  const url = 'https://example.test/shoppie/#shoppie=%5B%22Milk%22%2C%22Eggs%22%5D';
  const names = ['Milk', 'Eggs'];

  assert.deepEqual(progress.load(url, names), [
    { name: 'Milk', done: false },
    { name: 'Eggs', done: false },
  ]);

  progress.save(url, [
    { name: 'Milk', done: true },
    { name: 'Eggs', done: false },
  ]);
  assert.deepEqual(progress.load(url, names), [
    { name: 'Milk', done: true },
    { name: 'Eggs', done: false },
  ]);

  assert.deepEqual(progress.load(`${url}&other=1`, names), [
    { name: 'Milk', done: false },
    { name: 'Eggs', done: false },
  ]);
  assert.throws(
    () => progress.save(url, [{ name: 'Milk', done: 1 as unknown as boolean }]),
    TypeError,
  );
});
