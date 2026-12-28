import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ProductDictionary, withoutAmount } from '../../src/media/ProductDictionary';

const dictionary = new ProductDictionary();
const groceries = readFileSync('scripts/data/groceries.txt', 'utf8')
  .split('\n')
  .filter((line) => line && !line.startsWith('#'))
  .map((line) => line.split('|') as [string, string, string, string, string]);

describe('ProductDictionary', () => {
  it.each([
    ['en', 1],
    ['nl', 2],
    ['tr', 3],
    ['ja', 4],
  ] as const)('knows every common product in %s', async (lang, column) => {
    expect(groceries.length).toBeGreaterThan(100);
    const wrong: string[] = [];
    for (const row of groceries) {
      for (const name of row[column].split(',').filter(Boolean)) {
        const found = await dictionary.find(name, lang);
        if (found !== row[0]) wrong.push(`${name}: ${found} instead of ${row[0]}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it.each([
    ['Apple', 'en', 'Apple'],
    ['turkey', 'en', 'Turkey as food'],
    ['date', 'en', 'Q1652093'],
    ['Hindi', 'tr', 'Turkey as food'],
    ['MISIR', 'tr', 'Sweet corn'],
    ['sut', 'tr', 'Milk'],
    ['kiwi’s', 'nl', 'Q13194'],
    ['リンゴ', 'ja', 'Apple'],
    ['ﾘﾝｺﾞ', 'ja', 'Apple'],
    ['バター', 'ja', 'Butter'],
    ['卵', 'ja', 'Eggs as food'],
    ['みそ', 'ja', 'Q235169'],
  ])('reads "%s" (%s) as the thing you buy', async (name, lang, product) => {
    expect(await dictionary.find(name, lang)).toBe(product);
  });

  it('falls back to other languages and to the last words', async () => {
    expect(await dictionary.find('elma', 'en')).toBeNull();
    expect(await dictionary.findInOtherLanguages('elma', 'en')).toBe('Apple');
    expect(await dictionary.findByLastWords('kırmızı elma', 'tr')).toBe('Apple');
    expect(await dictionary.findByLastWords('zzz', 'tr')).toBeNull();
    expect(await dictionary.find('constructor', 'en')).toBeNull();
    expect(await dictionary.findInOtherLanguages('牛乳', 'tr')).toBe('Milk');
    expect(await dictionary.findByLastWords('有機りんご', 'ja')).toBe('Apple');
    expect(await dictionary.findByLastWords('青森 りんご', 'ja')).toBe('Apple');
    expect(await dictionary.findByLastWords('ぬぬぬ', 'ja')).toBeNull();
  });

  it('ignores amounts', () => {
    expect(withoutAmount('2 kg elma')).toBe('elma');
    expect(withoutAmount('milk 1,5 l')).toBe('milk');
    expect(withoutAmount('3x eieren')).toBe('eieren');
    expect(withoutAmount('7up')).toBe('7up');
    expect(withoutAmount('42')).toBe('42');
    expect(withoutAmount('りんご3個')).toBe('りんご');
    expect(withoutAmount('牛乳1L')).toBe('牛乳');
    expect(withoutAmount('卵 ２パック')).toBe('卵');
    expect(withoutAmount('豚肉300g')).toBe('豚肉');
    expect(withoutAmount('100%オレンジジュース')).toBe('100%オレンジジュース');
  });
});
