import en from './en.js';
import nl from './nl.js';
import tr from './tr.js';

const translations = { en, nl, tr };

export function t(lang, key, vars = {}) {
  let value = translations[lang]?.[key] || translations.en[key] || key;
  Object.entries(vars).forEach(([name, replacement]) => {
    value = value.replaceAll(`{${name}}`, String(replacement));
  });
  return value;
}
