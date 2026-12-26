import type { ListItem, SharedItem } from '../domain/ShoppingItem';
import { SharedListProgress } from '../share/SharedListProgress';
import { byId } from '../ui/dom';
import { renderList } from '../ui/ListRenderer';
import type { Messages } from '../ui/Messages';
import type { ListPage } from './ListPage';

/** A snapshot somebody sent: items can only be ticked off, on this device. */
export class SharedListPage implements ListPage {
  readonly shared = true;
  private readonly progress = new SharedListProgress();
  private readonly items: ListItem[];
  private readonly messages: Messages;

  constructor(snapshot: SharedItem[], messages: Messages) {
    this.messages = messages;
    this.items = this.restore(snapshot);
  }

  open(): void {
    byId('sharedNote').hidden = false;
    byId('add').hidden = true;
    byId<HTMLButtonElement>('share').disabled = false;
    this.render();
  }

  render(): void {
    renderList(this.items, {
      shared: true,
      actions: (item) => ({ toggle: () => this.toggle(item) }),
    });
  }

  /** On a shared page the button is "home": back to your own list. */
  shareButtonPressed(): void {
    const home = new URL(location.href);
    home.search = '';
    home.hash = '';
    location.assign(home.href);
  }

  private restore(snapshot: SharedItem[]): ListItem[] {
    try {
      const names = snapshot.map((item) => item.name);
      return this.progress
        .load(location.href, names)
        .map((item, index) => ({ ...item, picture: snapshot[index]?.picture ?? null }));
    } catch {
      this.messages.error('sharedProgressLoadFailed');
      return snapshot.map(({ name, picture }) => ({ name, done: false, picture }));
    }
  }

  private toggle(item: ListItem): void {
    item.done = !item.done;
    try {
      this.progress.save(location.href, this.items);
    } catch {
      item.done = !item.done;
      this.messages.error('sharedProgressSaveFailed');
      return;
    }
    this.render();
  }
}
