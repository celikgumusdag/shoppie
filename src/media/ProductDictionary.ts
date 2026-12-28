import { foldName } from './foldName';

type Names = Record<string, string>;

const files = import.meta.glob<Names>('./dictionary/*.json', { import: 'default' });
const LANGUAGES = ['en', 'nl', 'tr', 'ja'];

/** Amounts and units people type along with an item: "2x", "1,5 kg", "500 ml". */
const AMOUNT =
  /(^|\s)\d+([.,]\d+)?\s*(x|kg|g|gr|gram|l|lt|liter|litre|ml|cl|pcs|adet|stuks?)?(?=\s|$)/gi;

/** In Japanese they follow without a space: "牛乳1L", "卵2パック", "りんご３個". */
const JAPANESE_AMOUNT =
  /[\d０-９]+([.．][\d０-９]+)?\s*(個|本|枚|袋|箱|缶|玉|束|丁|匹|尾|切れ|人前|人分|パック|つ|kg|g|ml|l|キロ|グラム|リットル)(?![\p{L}\p{N}])/giu;
const JAPANESE = /[\u3040-\u30FF\u4E00-\u9FFF\uFF66-\uFF9F]/;

export function withoutAmount(name: string): string {
  const rest = JAPANESE.test(name) ? name.replace(JAPANESE_AMOUNT, ' ') : name;
  return rest.replace(AMOUNT, ' ').replace(/\s+/g, ' ').trim() || name.trim();
}

/** Says which product a name means: an English Wikipedia title or a Wikidata ID. */
export class ProductDictionary {
  async find(name: string, lang: string): Promise<string | null> {
    const names = await this.load(lang);
    return lookUp(names, foldName(name));
  }

  /** For names typed in another language than the one the app is set to. */
  async findInOtherLanguages(name: string, lang: string): Promise<string | null> {
    for (const other of LANGUAGES) {
      if (other === lang) continue;
      const product = await this.find(name, other);
      if (product) return product;
    }
    return null;
  }

  /** "organic red apples" → "red apples" → "apples": the last words name the product. */
  async findByLastWords(name: string, lang: string): Promise<string | null> {
    const names = await this.load(lang);
    const words = foldName(name).split(' ');
    for (let start = 1; start < words.length; start++) {
      const product = lookUp(names, words.slice(start).join(' '));
      if (product) return product;
    }
    // Japanese has no spaces between words: "有機りんご" → "りんご".
    const key = words.join('');
    if (!JAPANESE.test(key)) return null;
    for (let start = 1; start < key.length - 1; start++) {
      const product = lookUp(names, key.slice(start));
      if (product) return product;
    }
    return null;
  }

  private async load(lang: string): Promise<Names> {
    return (await files[`./dictionary/${lang}.json`]?.()) ?? {};
  }
}

function lookUp(names: Names, key: string): string | null {
  return Object.hasOwn(names, key) ? (names[key] ?? null) : null;
}
