import type { ListRepository } from '../data/ListRepository';
import type { SyncStore } from '../data/SyncStore';
import type { ItemChange, LiveLists } from './LiveLists';

/** Pictures make changes big, so they go out in small groups. */
const GROUP = 8;

/** 'gone': the database lost the list. 'deleted': somebody deleted it for everyone. */
export type SyncResult = 'done' | 'offline' | 'gone' | 'deleted';

/** Keeps the lists on this device and their shared copies the same. */
export class ListSync {
  private readonly running = new Map<number, Promise<SyncResult>>();
  private readonly again = new Set<number>();
  private readonly lists: ListRepository;
  private readonly store: SyncStore;
  private readonly live: LiveLists;
  private readonly shrink: (picture: string) => Promise<string>;
  private readonly changed: () => void;

  constructor(options: {
    lists: ListRepository;
    store: SyncStore;
    live: LiveLists;
    /** Makes a picture small enough to send. */
    shrink: (picture: string) => Promise<string>;
    /** Called when something came in from the others. */
    changed: () => void;
  }) {
    this.lists = options.lists;
    this.store = options.store;
    this.live = options.live;
    this.shrink = options.shrink;
    this.changed = options.changed;
  }

  /** One exchange at a time per list; a call in the meantime leads to one more. */
  sync(listId: number): Promise<SyncResult> {
    const running = this.running.get(listId);
    if (running) {
      this.again.add(listId);
      return running;
    }
    const exchange = this.exchange(listId).finally(() => {
      this.running.delete(listId);
      if (this.again.delete(listId)) void this.sync(listId);
    });
    this.running.set(listId, exchange);
    return exchange;
  }

  private async exchange(listId: number): Promise<SyncResult> {
    try {
      do {
        const list = this.lists.get(listId);
        if (!list?.remoteId) return 'done';
        const { version, newName } = this.store.state(listId);
        const items = this.store.outgoing(listId, GROUP);
        const changes = await Promise.all(items.map(({ change }) => this.prepare(change)));
        const update = await this.live.sync(list.remoteId, version, newName, changes);
        // The list may have been removed from this device in the meantime.
        if (!this.lists.get(listId)) return 'done';
        if (update === 'deleted') {
          await this.lists.remove(listId);
          this.changed();
          return 'deleted';
        }
        if (!update) {
          await this.lists.stopSharing(listId);
          this.changed();
          return 'gone';
        }
        if (await this.store.receive(listId, { items, name: newName }, update)) this.changed();
      } while (this.store.isWaiting(listId));
      return 'done';
    } catch (error) {
      console.warn(error);
      return 'offline';
    }
  }

  private async prepare(change: ItemChange): Promise<ItemChange> {
    if (!change.picture) return change;
    try {
      return { ...change, picture: await this.shrink(change.picture) };
    } catch {
      return { ...change, picture: null };
    }
  }
}
