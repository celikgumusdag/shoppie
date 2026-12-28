import en, { type MessageKey } from './en';
import ja from './ja';
import nl from './nl';
import tr from './tr';

export type { MessageKey };
export const LANGUAGES = ['en', 'nl', 'tr', 'ja'] as const;
export type Language = (typeof LANGUAGES)[number];

const translations: Record<string, Partial<Record<string, string>>> = { en, nl, tr, ja };

/** Looks up a text, falling back to English and then to the key itself. */
export function t(lang: string, key: string, vars: Record<string, string | number> = {}): string {
  let value = translations[lang]?.[key] || translations.en?.[key] || key;
  for (const [name, replacement] of Object.entries(vars)) {
    value = value.replaceAll(`{${name}}`, String(replacement));
  }
  return value;
}
