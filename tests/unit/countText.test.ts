import { expect, it } from 'vitest';
import { countText } from '../../src/ui/countText';

const list = (bought: number, toBuy: number) =>
  [...Array(bought).fill(true), ...Array(toBuy).fill(false)].map((done) => ({
    name: 'x',
    picture: null,
    done,
  }));

it.each([
  [
    'tr',
    'Listede henüz ürün yok',
    '4 ürün alınacak',
    '2 ürün kaldı',
    '1 ürün kaldı',
    'Hepsi alındı 🎉',
  ],
  ['en', 'Nothing in the list yet', '4 items to buy', '2 items left', '1 item left', 'All done 🎉'],
  [
    'nl',
    'Nog niets in de lijst',
    '4 producten te kopen',
    'Nog 2 producten',
    'Nog 1 product',
    'Alles gekocht 🎉',
  ],
  ['ja', 'リストにはまだ何もありません', '買うもの4点', '残り2点', '残り1点', '買い物完了 🎉'],
])('says in %s how much there is left to buy', (lang, empty, all, some, one, none) => {
  expect(countText(list(0, 0), lang)).toBe(empty);
  expect(countText(list(0, 4), lang)).toBe(all);
  expect(countText(list(2, 2), lang)).toBe(some);
  expect(countText(list(3, 1), lang)).toBe(one);
  expect(countText(list(4, 0), lang)).toBe(none);
});

it('has a singular for a list of one item', () => {
  expect(countText(list(0, 1), 'en')).toBe('1 item to buy');
  expect(countText(list(0, 1), 'nl')).toBe('1 product te kopen');
});
