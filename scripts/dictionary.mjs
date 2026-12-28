// Builds src/media/dictionary/*.json, which links product names to one product.
// Usage: node scripts/dictionary.mjs <folder of an openfoodfacts-server checkout>
// (Node 22.18+ runs the imported .ts file directly.)
import { readFileSync, writeFileSync } from 'node:fs';
import { foldName } from '../src/media/foldName.ts';

const LANGUAGES = ['en', 'nl', 'tr', 'ja'];
const SOURCES = [
  'food/ingredients',
  'food/categories',
  'beauty/categories',
  'product/categories',
];
const MAX_NAME = 40;
const source = process.argv[2];
if (!source) throw new Error('Pass the folder of an openfoodfacts-server checkout');

const dictionaries = Object.fromEntries(LANGUAGES.map((lang) => [lang, new Map()]));
const add = (lang, name, product) => {
  const key = foldName(name);
  // One character is a whole word in Japanese, such as rice, egg and salt.
  if (key.length < (lang === 'ja' ? 1 : 2) || key.length > MAX_NAME || /^\d+$/.test(key)) return;
  if (!dictionaries[lang].has(key)) dictionaries[lang].set(key, product);
};

// The hand-checked list goes first, so it wins.
for (const line of readFileSync('scripts/data/groceries.txt', 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue;
  const [product, ...names] = line.split('|');
  LANGUAGES.forEach((lang, i) => {
    for (const name of names[i].split(',')) add(lang, name, product);
  });
}

for (const file of SOURCES) {
  const text = readFileSync(`${source}/taxonomies/${file}.txt`, 'utf8');
  for (const entry of text.split(/\n\s*\n/)) {
    const product = entry.match(/^wikidata:en:\s*(Q\d+)/m)?.[1];
    if (!product) continue;
    for (const [, lang, names] of entry.matchAll(/^(en|nl|tr|ja):\s*(.+)$/gm)) {
      for (const name of names.split(/(?<!\\)[,、]/)) add(lang, name.replaceAll('\\', ''), product);
    }
  }
}

for (const [lang, names] of Object.entries(dictionaries)) {
  const sorted = Object.fromEntries([...names].sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(`src/media/dictionary/${lang}.json`, `${JSON.stringify(sorted, null, 0)}\n`);
  console.log(lang, names.size);
}
