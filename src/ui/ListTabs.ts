import type { ShoppingList } from '../domain/ShoppingList';
import { createElement } from './createElement';
import { byId } from './dom';

const PEOPLE =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.4c2.1.8 3.5 2.8 3.5 5.6"/></svg>';

/** The row with all lists under the header, one tap away from each other. */
export function renderTabs(
  lists: ShoppingList[],
  selectedId: number,
  options: {
    name: (list: ShoppingList) => string;
    sharedLabel: string;
    select: (id: number) => void;
  },
): void {
  let current: HTMLElement | null = null;
  const tabs = lists.map((list) => {
    const tab = createElement('button', 'tab', options.name(list)) as HTMLButtonElement;
    tab.type = 'button';
    if (list.id === selectedId) {
      tab.setAttribute('aria-current', 'true');
      current = tab;
    }
    if (list.remoteId) {
      const icon = createElement('span', 'people');
      icon.innerHTML = PEOPLE;
      icon.setAttribute('role', 'img');
      icon.setAttribute('aria-label', options.sharedLabel);
      tab.prepend(icon);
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
