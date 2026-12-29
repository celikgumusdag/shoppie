import type { ListItem } from '../domain/ShoppingItem';
import { t } from '../i18n';
import { animateRows, rememberRows } from './boughtEffect';
import { countText } from './countText';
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
  const before = rememberRows(list);
  list.replaceChildren(...rows);
  animateRows(rows, before);
  renderSummary(items, view.shared, lang);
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
  hint.hidden = shared || !items.length;
}
