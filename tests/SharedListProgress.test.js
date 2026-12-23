import assert from 'node:assert/strict';
import { SharedListProgress } from '../src/share/SharedListProgress.js';

function createStorage() {
  const values = new Map();
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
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
assert.throws(() => progress.save(url, [{ name: 'Milk', done: 1 }]), TypeError);

console.log('SharedListProgress tests passed.');
