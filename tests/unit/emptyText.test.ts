import { expect, test } from 'vitest';
import { emptyText } from '../../src/ui/emptyText';

test.each([
  ['tr', 'Market', 'Market listeniz boş.'],
  ['tr', 'Alışveriş listesi', 'Alışveriş listeniz boş.'],
  ['tr', 'MUTFAK LİSTESİ', 'MUTFAK listeniz boş.'],
  ['en', 'Kitchen', 'Your Kitchen list is empty.'],
  ['en', 'Shopping list', 'Your Shopping list is empty.'],
  ['nl', 'Boodschappen', 'Je lijst “Boodschappen” is leeg.'],
  ['ja', 'キッチン', '「キッチン」は空です。'],
])('says in %s that %s is empty', (lang, name, text) => {
  expect(emptyText(name, lang)).toBe(text);
});
