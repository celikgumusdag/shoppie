import type { ShoppingList } from '../domain/ShoppingList';
import { createElement } from './createElement';
import { byId } from './dom';

/** The row with all lists under the header, one tap away from each other. */
export function renderTabs(
  lists: ShoppingList[],
  selectedId: number,
  options: {
    name: (list: ShoppingList) => string;
    select: (id: number) => void;
  },
): void {
  let current: HTMLElement | null = null;
  const tabs = lists.map((list) => {
    const tab = createElement('button', 'tab');
    tab.type = 'button';
    tab.append(createElement('span', 'tab-name', options.name(list)));
    tab.dataset.id = String(list.id);
    if (list.id === selectedId) {
      tab.setAttribute('aria-current', 'true');
      current = tab;
    }
    if (list.remaining) tab.append(createElement('span', 'badge', String(list.remaining)));
    tab.onclick = () => options.select(list.id);
    return tab;
  });
  const row = byId('tabs');
  const scrolled = row.scrollLeft;
  row.replaceChildren(...tabs);
  row.scrollLeft = scrolled;
  (current as HTMLElement | null)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
