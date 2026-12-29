import { foldName } from '../media/foldName';
import { withoutAmount } from '../media/ProductDictionary';
import table from './products.txt?raw';

const JAPANESE = /[\u3040-\u30FF\u3400-\u9FFF]/;

let emojis: Map<string, string> | undefined;

/**
 * The emoji of the product a name means, in any language; null if unknown. In
 * "organic milk" or "biologische melk" the product comes last, so the end of a name
 * counts when the whole of it says nothing.
 */
export function productEmoji(name: string): string | null {
  emojis ??= read();
  const key = foldName(withoutAmount(name));
  for (const end of endings(key)) {
    // One banana and several bananas look the same.
    for (const form of [end, `${end}s`, `${end}es`, end.replace(/s$/, '')]) {
      const found = emojis.get(form);
      if (found) return found;
    }
  }
  return null;
}

/** The name, then ever shorter ends of it: by word, and in Japanese by character. */
function endings(key: string): string[] {
  if (JAPANESE.test(key)) {
    // A single character at the end of a longer word seldom means the same.
    return [
      key,
      ...Array.from({ length: Math.max(key.length - 2, 0) }, (_, i) => key.slice(i + 1)),
    ];
  }
  const words = key.split(' ');
  return words.map((_, i) => words.slice(i).join(' '));
}

function read(): Map<string, string> {
  const found = new Map<string, string>();
  for (const line of table.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const columns = line.split('|');
    const emoji = columns[4];
    if (!emoji) continue;
    for (const entry of columns.slice(0, 4).join(',').split(/[,=]/)) {
      const key = foldName(entry);
      // The most bought come first, and keep a name two products share.
      if (key && !found.has(key)) found.set(key, emoji);
    }
  }
  return found;
}
