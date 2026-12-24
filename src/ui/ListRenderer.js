import { showPicture } from './PictureViewer.js';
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

  render(items, { readOnly = false, onSharedToggle = null } = {}) {
    const lang = document.documentElement.lang || 'en';
    const shared = typeof onSharedToggle === 'function';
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

      card.tabIndex = readOnly ? -1 : 0;
      card.setAttribute(
        'aria-label',
        readOnly
          ? item.name
          : t(lang, shared ? 'sharedItemAria' : 'itemAria', {
              name: item.name,
              status: item.done ? `, ${t(lang, 'bought')}` : ''
            })
      );
      card.append(pic, this.#createElement('span', 'name', item.name));
      if (shared && item.picture) {
        const open = () => showPicture(item.picture, item.name, t(lang, 'closeLabel'));
        pic.classList.add('zoom');
        pic.draggable = false;
        pic.tabIndex = 0;
        pic.setAttribute('role', 'button');
        pic.onclick = open;
        pic.onkeydown = e => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          e.stopPropagation();
          open();
        };
      }
      if (shared) {
        this.gestures.attach(li, card, item, {
          onToggle: onSharedToggle,
          onEdit: null,
          onDelete: null,
          onOpenEditor: null
        });
      } else if (!readOnly) {
        this.gestures.attach(li, card, item);
      }
      li.append(card);
      return li;
    });

    this.el.list.replaceChildren(...nodes);
    const remaining = items.filter(i => !i.done).length;
    this.el.count.textContent = items.length
      ? t(lang, 'count', { remaining, total: items.length })
      : t(lang, 'emptyCount');
    this.el.empty.hidden = Boolean(items.length);
    this.el.clear.hidden = readOnly || shared || !items.length;
    if (shared) {
      this.el.hint.textContent = t(lang, 'sharedHint');
      this.el.hint.hidden = false;
    } else {
      this.el.hint.hidden = readOnly || !items.length;
    }
  }
}
