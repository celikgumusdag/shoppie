import { t } from '../languages/index.js';

export class ListRenderer {
  constructor(elements, gestures) {
    this.el = elements;
    this.gestures = gestures;
  }

  #createElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  render(items) {
    const lang = document.documentElement.lang || 'en';
    const nodes = items.map(item => {
      const li = this.#createElement('li', item.done ? 'done' : '');
      const card = this.#createElement('div', 'card');
      const pic = this.#createElement(
        item.picture ? 'img' : 'div',
        'pic',
        item.picture ? '' : item.name[0].toUpperCase()
      );
      if (item.picture) {
        pic.src = item.picture;
        pic.alt = item.name;
      }

      card.tabIndex = 0;
      card.setAttribute(
        'aria-label',
        t(lang, 'itemAria', {
          name: item.name,
          status: item.done ? `, ${t(lang, 'bought')}` : ''
        })
      );
      card.append(pic, this.#createElement('span', 'name', item.name));
      this.gestures.attach(li, card, item);
      li.append(card);
      return li;
    });

    this.el.list.replaceChildren(...nodes);
    const remaining = items.filter(i => !i.done).length;
    this.el.count.textContent = items.length
      ? t(lang, 'count', { remaining, total: items.length })
      : t(lang, 'emptyCount');
    this.el.empty.hidden = Boolean(items.length);
    this.el.clear.hidden = this.el.hint.hidden = !items.length;
  }
}
