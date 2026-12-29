import type { ListItem } from '../domain/ShoppingItem';
import { productEmoji } from '../names/productEmoji';
import { createElement } from './createElement';
import { showPicture } from './showPicture';

/** Instead of a picture: what the product looks like, or else its first letter. */
function placeholder(name: string): HTMLElement {
  const emoji = productEmoji(name);
  const element = createElement(
    'div',
    emoji ? 'pic emoji' : 'pic',
    emoji ?? name.charAt(0).toUpperCase(),
  );
  element.setAttribute('aria-hidden', 'true');
  return element;
}

/** The visual part of one list row. */
export function itemCard(item: ListItem, ariaLabel: string) {
  const li = createElement('li', item.done ? 'done' : '');
  if (item.id) li.dataset.id = String(item.id);
  const card = createElement('div', 'card');
  const picture = item.picture ? createElement('img', 'pic') : placeholder(item.name);
  if (item.picture && picture instanceof HTMLImageElement) {
    picture.src = item.picture;
    picture.alt = item.name;
  }

  card.tabIndex = 0;
  card.setAttribute('aria-label', ariaLabel);
  const name = createElement('span', 'name');
  // The inner span carries the line through the name, over as many lines as it takes.
  name.append(createElement('span', '', item.name));
  card.append(picture, name);
  li.append(card);
  return { li, card, picture };
}

/** Lets a picture be tapped to see it full size. */
export function makeZoomable(element: HTMLElement, item: ListItem, closeLabel: string): void {
  const { picture, name } = item;
  if (!picture) return;
  const open = () => showPicture(picture, name, closeLabel);
  element.classList.add('zoom');
  element.draggable = false;
  element.tabIndex = 0;
  element.setAttribute('role', 'button');
  element.onclick = open;
  element.onkeydown = (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    event.stopPropagation();
    open();
  };
}
