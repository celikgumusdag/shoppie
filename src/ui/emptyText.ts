import { t } from '../i18n';

/** "Market listesi" already says it is a list, so the sentence doesn't say it twice. */
const LIST_WORD: Record<string, RegExp> = {
  en: /\s+list$/i,
  tr: /\s+l[iİ]ste(s[iİ]|m|m[iİ]z)?$/i,
};

/** Says which list is empty, in the language of the app. */
export function emptyText(listName: string, lang: string): string {
  const word = LIST_WORD[lang];
  return t(lang, 'emptyNamed', { name: word ? listName.replace(word, '') : listName });
}
