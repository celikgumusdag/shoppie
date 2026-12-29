import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../../src/i18n';
import { ProductDictionary } from '../../src/media/ProductDictionary';
import { suggestNames } from '../../src/names/suggestNames';

const suggest = (
  typed: string,
  language: string,
  { own = [], onList = [], limit = 3 }: { own?: string[]; onList?: string[]; limit?: number } = {},
) => suggestNames({ typed, language, own, onList, limit });
const names = (...options: Parameters<typeof suggest>) =>
  suggest(...options).map(({ name }) => name);

describe('suggesting names', () => {
  it('suggests what everybody buys, the most bought first', () => {
    expect(names('pe', 'tr')).toEqual(['Peynir', 'Peçete', 'Pekmez']);
    expect(names('ka', 'nl')[0]).toBe('Kaas');
    expect(names('mi', 'en')[0]).toBe('Milk');
    expect(names('xyz', 'en')).toEqual([]);
  });

  it('forgives accents, Turkish dots and capitals', () => {
    expect(names('cilek', 'tr')[0]).toBe('Çilek');
    expect(names('ISP', 'tr')[0]).toBe('Ispanak');
    expect(names('inc', 'tr')[0]).toBe('İncir');
  });

  it('puts a plain name before the longer ones that begin with it', () => {
    expect(names('çik', 'tr')[0]).toBe('Çikolata');
    expect(names('choc', 'en')[0]).toBe('Chocolate');
    expect(names('choc', 'nl')[0]).toBe('Chocolade');
    expect(names('チョコ', 'ja')[0]).toBe('チョコレート');
  });

  it('puts names with the accent that was typed first', () => {
    expect(names('sü', 'tr')[0]).toBe('Süt');
    expect(names('su', 'tr')[0]).toBe('Su');
  });

  it('puts what is bought often in the Netherlands first', () => {
    expect(names('ru', 'nl')).toContain('Rundergehakt');
    expect(names('pi', 'nl')).toContain('Pindakaas');
    expect(names('kip', 'nl').slice(0, 2)).toEqual(['Kip', 'Kipfilet']);
  });

  it('waits for the second letter, but not in Japanese', () => {
    expect(names('p', 'tr')).toEqual([]);
    expect(names(' p ', 'tr')).toEqual([]);
    expect(names('', 'ja')).toEqual([]);
    expect(names('ぎ', 'ja')).toContain('牛乳');
  });

  it('finds Japanese names by their sound, also halfway through one', () => {
    expect(names('ぎゅう', 'ja')).toContain('牛乳');
    expect(names('とま', 'ja')[0]).toBe('トマト');
    expect(names('とm', 'ja')).toEqual(names('と', 'ja'));
    expect(names('牛', 'ja')[0]).toBe('牛乳');
  });

  it('puts your own names first, in the order given and as you wrote them', () => {
    const own = ['Peynirli börek', 'peynir', 'Beyaz peynir'];
    expect(names('pe', 'tr', { own })).toEqual(['Peynirli börek', 'peynir', 'Peçete']);
    // In a later word only after everything that starts with it.
    const all = names('peyn', 'tr', { own, limit: 20 });
    expect(all.indexOf('Beyaz peynir')).toBeGreaterThan(all.indexOf('Peynirli çubuk'));
    expect(all.indexOf('Beyaz peynir')).toBeLessThan(all.indexOf('Kaşar peyniri'));
  });

  it('tells what is on the list already', () => {
    expect(suggest('ekm', 'tr', { onList: ['ekmek'], own: ['Ekmek'] })[0]).toEqual({
      name: 'ekmek',
      own: true,
      onList: true,
    });
    const own = ['Peynir', 'Peçete'];
    expect(names('pe', 'tr', { own, onList: ['Peçete'], limit: 2 })).toEqual(own);
  });

  it('knows which product every name means, to find its pictures', async () => {
    const dictionary = new ProductDictionary();
    const lines = readFileSync('src/names/products.txt', 'utf8').trim().split('\n');
    const unknown: string[] = [];
    for (const line of lines.filter((each) => !each.startsWith('#'))) {
      for (const [column, entries] of line.split('|').slice(0, LANGUAGES.length).entries()) {
        for (const entry of entries.split(',').filter(Boolean)) {
          const name = entry.split('=')[0] as string;
          if (!(await dictionary.find(name, LANGUAGES[column] as string))) unknown.push(name);
        }
      }
    }
    expect(unknown).toEqual([]);
  });

  it('has a well-formed list of products', () => {
    const lines = readFileSync('src/names/products.txt', 'utf8').trim().split('\n');
    const rows = lines.filter((line) => !line.startsWith('#')).map((line) => line.split('|'));
    // The four languages, and often an emoji after them.
    const columns = [LANGUAGES.length, LANGUAGES.length + 1];
    expect(rows.filter((row) => !columns.includes(row.length))).toEqual([]);
    LANGUAGES.forEach((language, column) => {
      const all = rows.flatMap((row) => row[column]?.split(',') ?? []).filter(Boolean);
      expect(all.length).toBeGreaterThan(1000);
      expect(all.filter((name) => name !== name.trim() || name.length > 40)).toEqual([]);
      const twice = all.filter((name, i) => all.indexOf(name) !== i);
      expect(twice, language).toEqual([]);
      if (language === 'ja') {
        // Without how it is typed, a name in kanji would only be found once converted.
        expect(all.filter((name) => /[\u4E00-\u9FFF]/.test(name) && !name.includes('='))).toEqual(
          [],
        );
      }
    });
  });
});
