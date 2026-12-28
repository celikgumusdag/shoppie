import type { DeviceStore } from '../data/DeviceStore';
import type { ListRepository } from '../data/ListRepository';
import type { ListSync } from './ListSync';
import { isRemoteId, type LiveLists } from './LiveLists';

/** Gives Safari and the app on the home screen of one device the same lists. */
export class DeviceSync {
  private running: Promise<void> | null = null;
  private again = false;
  private readonly store: DeviceStore;
  private readonly lists: ListRepository;
  private readonly listSync: ListSync;
  private readonly live: LiveLists;
  private readonly changed: () => void;

  constructor(options: {
    store: DeviceStore;
    lists: ListRepository;
    listSync: ListSync;
    live: LiveLists;
    /** Called when a list came or went. */
    changed: () => void;
  }) {
    this.store = options.store;
    this.lists = options.lists;
    this.listSync = options.listSync;
    this.live = options.live;
    this.changed = options.changed;
  }

  async connect(remoteId: string): Promise<void> {
    if (!isRemoteId(remoteId) || this.store.state()) return;
    await this.store.connect(remoteId);
  }

  /** For after a change here: only bothers the database when there is something to tell. */
  async send(): Promise<void> {
    if (this.store.state() && this.store.outgoing().length) await this.sync();
  }

  sync(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = this.exchangeAll().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async exchangeAll(): Promise<void> {
    try {
      do {
        this.again = false;
        await this.exchange();
      } while (this.again);
    } catch (error) {
      // No connection: everything is still marked, for the next time.
      console.warn(error);
    }
  }

  private async exchange(): Promise<void> {
    let restored = false;
    let sent = this.store.outgoing();
    do {
      const state = this.store.state();
      if (!state) return;
      const update = await this.live.sync(state.remoteId, state.version, null, sent);
      if (update === 'deleted') return;
      if (!update) {
        await this.store.startOver();
        sent = this.store.outgoing();
        // Nothing to share yet, so nothing worth storing either.
        if (!sent.length) return;
        if (restored) throw new Error('The lists of this device could not be stored.');
        restored = true;
        await this.live.restore(state.remoteId, '');
        continue;
      }
      for (const remoteId of await this.store.receive(sent, update)) {
        const list = this.lists.findShared(remoteId);
        if (!list) continue;
        await this.lists.remove(list.id);
        this.changed();
      }
      for (const remoteId of this.store.missing()) await this.fetch(remoteId);
      sent = this.store.outgoing();
    } while (sent.length);
  }

  private async fetch(remoteId: string): Promise<void> {
    if (!isRemoteId(remoteId)) return;
    if (!this.lists.findShared(remoteId)) {
      const result = await this.listSync.adopt(remoteId);
      // The other side may still have it, and bring it back when it is opened there.
      if (result === 'unknown') return;
      if (result !== 'deleted') this.changed();
    }
    // For a deleted list this makes it count as removed, which is then passed on.
    await this.store.arrived(remoteId);
  }
}
