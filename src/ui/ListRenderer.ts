import { HINT_OPENS, HINT_STORAGE_KEY } from '../config';
import type { ListItem } from '../domain/ShoppingItem';
import { t } from '../i18n';
import { animateRows, rememberRows, settleRows } from './boughtEffect';
import { countText } from './countText';
import { createElement } from './createElement';
import { byId } from './dom';
import { attachGestures, type CardActions } from './GestureController';
import { itemCard, makeZoomable } from './itemCard';

/** How a list behaves: your own, or one somebody shared with you. */
export interface ListView<T extends ListItem> {
  shared: boolean;
  actions: (item: T) => CardActions;
}

export function renderList<T extends ListItem>(items: T[], view: ListView<T>): void {
  const lang = document.documentElement.lang || 'en';
  const rows = items.map((item) => {
    const label = t(lang, view.shared ? 'sharedItemAria' : 'itemAria', {
      name: item.name,
      status: item.done ? `, ${t(lang, 'bought')}` : '',
    });
    const { li, card, picture } = itemCard(item, label);
    makeZoomable(picture, item, t(lang, 'closeLabel'));
    attachGestures(li, card, item, view.actions(item));
    li.dataset.key = String(item.id ?? item.name);
    return li;
  });
  const list = byId('list');
  const bought = items.filter((item) => item.done).length;
  const before = rememberRows(list);
  list.replaceChildren(...rows);
  if (bought) list.insertBefore(foldRow(list, bought, lang), rows.find(isDone) ?? null);
  animateRows(list, rows, before);
  renderSummary(items, view.shared, lang);
}

const isDone = (row: HTMLElement) => row.classList.contains('done');

/** Above what is bought: shows or hides it. It stays as it was until the app is closed. */
function foldRow(list: HTMLElement, count: number, lang: string): HTMLLIElement {
  const row = createElement('li', 'fold');
  const button = createElement('button', '', t(lang, 'boughtSection', { count }));
  button.type = 'button';
  button.setAttribute('aria-expanded', String(list.classList.contains('show-bought')));
  button.onclick = () => {
    settleRows();
    // Or folding again would play the last effect once more.
    for (const each of list.children) each.classList.remove('just-done', 'just-undone');
    button.setAttribute('aria-expanded', String(list.classList.toggle('show-bought')));
  };
  row.append(button);
  return row;
}

let showHint: boolean | undefined;

/** The hint is for getting to know the app: only the first few times it is opened. */
function hintNeeded(): boolean {
  if (showHint !== undefined) return showHint;
  showHint = true;
  try {
    const opens = Number(localStorage.getItem(HINT_STORAGE_KEY)) || 0;
    showHint = opens < HINT_OPENS;
    if (showHint) localStorage.setItem(HINT_STORAGE_KEY, String(opens + 1));
  } catch {
    // Without storage, as in some private modes, the hint simply stays.
  }
  return showHint;
}

/** The counter, the hint and the empty-list message around the rows. */
function renderSummary(items: ListItem[], shared: boolean, lang: string): void {
  const remaining = items.filter((item) => !item.done).length;
  byId('count').textContent = countText(items, lang);
  const progress = byId('progress');
  progress.hidden = !items.length;
  const bar = progress.firstElementChild as HTMLElement;
  bar.style.width = `${items.length ? (100 * (items.length - remaining)) / items.length : 0}%`;
  byId('empty').hidden = Boolean(items.length);
  byId('clear').hidden = shared || !items.length;
  const hint = byId('hint');
  // The hint explains deleting and editing, which a shared list doesn't allow.
  hint.hidden = shared || !items.length || !hintNeeded();
}
