import en, { type MessageKey } from './en';
import nl from './nl';
import tr from './tr';

export type { MessageKey };
export type Language = 'en' | 'nl' | 'tr';

const translations: Record<string, Partial<Record<string, string>>> = { en, nl, tr };

/** Looks up a text, falling back to English and then to the key itself. */
export function t(lang: string, key: string, vars: Record<string, string | number> = {}): string {
  let value = translations[lang]?.[key] || translations.en?.[key] || key;
  for (const [name, replacement] of Object.entries(vars)) {
    value = value.replaceAll(`{${name}}`, String(replacement));
  }
  return value;
}
