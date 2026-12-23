import assert from 'node:assert/strict';
import { SharedListLink } from '../src/share/SharedListLink.js';

const baseUrl = 'https://example.test/shoppie/';
const link = new SharedListLink(baseUrl);
const names = ['potatoes', 'aardappelen', 'patates & onions'];

const url = link.create(names);
assert.equal(new URL(url).origin, 'https://example.test');
assert.equal(new URL(url).pathname, '/shoppie/');
assert.deepEqual(
  link.read(url),
  names.map(name => ({ name, picture: null }))
);
assert.equal(link.read(baseUrl), null);

const legacyUrl = `${baseUrl}#shoppie=${encodeURIComponent(JSON.stringify(names))}`;
assert.deepEqual(
  link.read(legacyUrl),
  names.map(name => ({ name, picture: null }))
);

const picture = 'data:image/jpeg;base64,SGVsbG8=';
const pictureUrl = link.create([{ name: 'Milk', picture }]);
assert.deepEqual(link.read(pictureUrl), [{ name: 'Milk', picture }]);

assert.throws(() => link.read(`${baseUrl}#shoppie=%7Bbroken`), TypeError);
const invalidPictureUrl = `${baseUrl}#shoppie=${encodeURIComponent(
  JSON.stringify([{ name: 'Milk', picture: 'https://example.test/image.jpg' }])
)}`;
assert.throws(() => link.read(invalidPictureUrl), TypeError);
assert.throws(() => link.create(['']), TypeError);
assert.throws(() => link.create([{ name: 'Milk', picture: 'https://example.test/image.jpg' }]), TypeError);
assert.throws(
  () => link.create([{ name: 'Milk', picture: `data:image/jpeg;base64,${'A'.repeat(9000)}` }]),
  RangeError
);
assert.throws(() => link.create(Array(201).fill('item')), RangeError);
assert.throws(() => link.create(Array(200).fill('a'.repeat(80))), RangeError);

console.log('SharedListLink tests passed.');
