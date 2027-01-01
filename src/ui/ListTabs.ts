import type { ShoppingList } from '../domain/ShoppingList';
import { createElement } from './createElement';
import { byId } from './dom';

/** The name of a list, with how much there is left to buy: in its tab, and where items are added. */
export function listLabel(name: string, remaining: number): HTMLElement[] {
  const label = [createElement('span', 'tab-name', name)];
  if (remaining) label.push(createElement('span', 'badge', String(remaining)));
  return label;
}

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
    tab.append(...listLabel(options.name(list), list.remaining));
    tab.dataset.id = String(list.id);
    if (list.id === selectedId) {
      tab.setAttribute('aria-current', 'true');
      current = tab;
    }
    tab.onclick = () => options.select(list.id);
    return tab;
  });
  const row = byId('tabs');
  const scrolled = row.scrollLeft;
  row.replaceChildren(...tabs);
  row.scrollLeft = scrolled;
  (current as HTMLElement | null)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
