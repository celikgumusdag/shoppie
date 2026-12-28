import { LANGUAGES } from '../i18n';
import { foldName } from '../media/foldName';
import table from './products.txt?raw';

export interface NameSuggestion {
  name: string;
  /** Added on this phone before. */
  own: boolean;
  /** Still to buy on the list that is open. */
  onList: boolean;
}

interface Candidate extends NameSuggestion {
  /** The name made comparable, and for Japanese also how it is typed. */
  keys: string[];
}

const JAPANESE = /[\u3040-\u30FF\u3400-\u9FFF]/;
/** The start of the next sound on a Japanese keyboard with Latin letters: とm for とま. */
const HALF_TYPED = /([\u3040-\u30FF\u3400-\u9FFF])[a-z]+$/;

const products = new Map<string, Candidate[]>();

/**
 * Names that start with what was typed, then names with a later word that does. In
 * both, your own go before the products everybody buys.
 */
export function suggestNames(options: {
  typed: string;
  language: string;
  /** The most used first. */
  own: string[];
  onList: string[];
  limit: number;
}): NameSuggestion[] {
  const typed = foldName(options.typed).replace(HALF_TYPED, '$1');
  // One character says little, except in Japanese.
  if (typed.length < (JAPANESE.test(typed) ? 1 : 2)) return [];

  const own = (name: string, onList: boolean): Candidate => ({
    name,
    own: true,
    onList,
    keys: [foldName(name)],
  });
  const candidates = [
    ...options.onList.map((name) => own(name, true)),
    ...options.own.map((name) => own(name, false)),
    ...productsIn(options.language),
  ];

  const ranks: NameSuggestion[][] = [[], [], [], []];
  const seen = new Set<string>();
  const usual = new Map(options.own.map((name, place) => [foldName(name), place]));
  for (const { keys, name, own, onList } of candidates) {
    const key = keys[0] as string;
    if (seen.has(key)) continue;
    const starts = keys.some((each) => each.startsWith(typed));
    if (!starts && !keys.some((each) => each.includes(` ${typed}`))) continue;
    seen.add(key);
    ranks[(starts ? 0 : 2) + (own ? 0 : 1)]?.push({ name, own, onList });
  }
  // What is on the list was collected first, but takes its place among your other names.
  const place = ({ name }: NameSuggestion) => usual.get(foldName(name)) ?? usual.size;
  for (const rank of [ranks[0], ranks[2]]) rank?.sort((a, b) => place(a) - place(b));
  for (const rank of [ranks[1], ranks[3]]) if (rank) shortNamesFirst(rank);
  // Someone who types an accent means it: sü is for süt, not for su.
  const accented = options.typed.trim().toLocaleLowerCase(options.language);
  if (!JAPANESE.test(accented) && accented !== typed) {
    const meant = ({ name }: NameSuggestion) =>
      name.toLocaleLowerCase(options.language).startsWith(accented) ? 0 : 1;
    for (const rank of ranks) rank.sort((a, b) => meant(a) - meant(b));
  }
  return ranks.flat().slice(0, options.limit);
}

/** Moves a name before the longer ones that begin with it: chocolate, chocolate milk. */
function shortNamesFirst(names: NameSuggestion[]): void {
  const keys = names.map(({ name }) => foldName(name));
  for (let i = 1; i < names.length; i++) {
    const key = keys[i] as string;
    const longer = keys.findIndex((each, place) => place < i && each.startsWith(key));
    if (longer < 0) continue;
    names.splice(longer, 0, ...names.splice(i, 1));
    keys.splice(longer, 0, ...keys.splice(i, 1));
  }
}

function productsIn(language: string): Candidate[] {
  const known = products.get(language);
  if (known) return known;
  const column = (LANGUAGES as readonly string[]).indexOf(language);
  const found = table
    .split('\n')
    .filter((line) => line && !line.startsWith('#'))
    .flatMap((line) => line.split('|')[column]?.split(',') ?? [])
    .filter(Boolean)
    .map((entry) => {
      const [name = '', typedAs] = entry.trim().split('=');
      const keys = (typedAs ? [name, typedAs] : [name]).map(foldName);
      return { name, own: false, onList: false, keys };
    });
  products.set(language, found);
  return found;
}
