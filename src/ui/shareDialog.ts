import type { ListItem } from '../domain/ShoppingItem';
import { createElement } from './createElement';
import { byId } from './dom';
import type { Messages } from './Messages';

const SHOWN_ITEMS = 3;

/**
 * Explains what sharing means before the link goes out: the name and the items
 * are shared, and whoever has the link can change them. `prepare` runs in the
 * meantime, because an iPhone only opens its share menu right after a tap.
 */
export function shareDialog<T>(options: {
  name: string;
  items: ListItem[];
  messages: Messages;
  /** Null when only a read-only copy can be shared. */
  prepare: () => Promise<T | null>;
  send: (prepared: T | null) => void;
}): void {
  const { items, messages } = options;
  const dialog = byId<HTMLDialogElement>('shareDialog');
  const button = byId<HTMLButtonElement>('shareSend');
  const showCopy = (copy: boolean) => {
    byId('shareTitle').textContent = messages.text(copy ? 'shareCopyTitle' : 'shareTitle');
    byId('sharePoints').hidden = copy;
    byId('shareCopyNote').hidden = !copy;
  };

  byId('shareName').textContent = options.name;
  byId('shareCount').textContent = items.length
    ? messages.text('count', {
        remaining: items.filter((item) => !item.done).length,
        total: items.length,
      })
    : messages.text('emptyCount');
  byId('shareItems').replaceChildren(...items.slice(0, SHOWN_ITEMS).map(chip));
  if (items.length > SHOWN_ITEMS) {
    byId('shareItems').append(createElement('li', '', `+${items.length - SHOWN_ITEMS}`));
  }
  // Without a share menu, as on most computers, the link goes to the clipboard.
  button.textContent = messages.text(
    typeof navigator.share === 'function' ? 'sendLink' : 'copyLink',
  );
  button.disabled = true;
  button.onclick = null;
  showCopy(false);
  byId('shareCancel').onclick = () => dialog.close();

  // A slow answer must not fill in a dialog that was closed or opened again.
  let open = true;
  dialog.onclose = () => {
    open = false;
  };
  dialog.showModal();

  void options.prepare().then((prepared) => {
    if (!open) return;
    showCopy(prepared === null);
    button.disabled = false;
    button.onclick = () => {
      dialog.close();
      options.send(prepared);
    };
  });
}

function chip(item: ListItem): HTMLLIElement {
  const element = createElement('li');
  if (item.picture) {
    const picture = createElement('img');
    picture.src = item.picture;
    picture.alt = '';
    element.append(picture);
  }
  element.append(createElement('span', '', item.name));
  return element;
}
