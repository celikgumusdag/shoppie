/** Half of a full-width character, as Japanese keyboards can type them: ﾘﾝｺﾞ, Ｌ. */
const WIDTHS = /[\uFF00-\uFFEF]+/g;
/** Katakana letters, 0x60 after the same letters in hiragana: リンゴ and りんご. */
const KATAKANA = /[\u30A1-\u30F6]/g;

/**
 * Makes names comparable: no capitals, accents, Turkish dots or punctuation, and one
 * way to write a Japanese sound. The two Japanese voicing marks stay: they make another
 * letter, so without them butter would no longer be butter.
 */
export function foldName(name: string): string {
  return name
    .replace(WIDTHS, (text) => text.normalize('NFKC'))
    .normalize('NFD')
    .replace(/(?![\u3099\u309A])\p{M}/gu, '')
    .normalize('NFC')
    .replace(KATAKANA, (letter) => String.fromCharCode(letter.charCodeAt(0) - 0x60))
    .toLowerCase()
    .replaceAll('ı', 'i')
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
