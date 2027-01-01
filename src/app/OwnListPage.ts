import { MAX_LIST_NAME, SELECTED_LIST_STORAGE_KEY, SUPABASE, SYNC_INTERVAL_MS } from '../config';
import type { LocalData } from '../data/openLocalData';
import type { ShoppingItem } from '../domain/ShoppingItem';
import type { ShoppingList } from '../domain/ShoppingList';
import { type InstallOffer, isApp } from '../install/InstallOffer';
import type { ImageProcessor } from '../media/ImageProcessor';
import { DeviceSync } from '../share/DeviceSync';
import { connectDevice } from '../share/deviceKey';
import { ListSync } from '../share/ListSync';
import { LiveLists, liveListUrl, readLiveListId } from '../share/LiveLists';
import type { ShareSheet } from '../share/ShareSheet';
import { confirmDialog } from '../ui/confirmDialog';
import { byId } from '../ui/dom';
import { emptyText } from '../ui/emptyText';
import type { ItemDraft, ItemEditor } from '../ui/ItemEditor';
import { renderList } from '../ui/ListRenderer';
import { renderTabs } from '../ui/ListTabs';
import { listDialog } from '../ui/listDialog';
import type { Messages } from '../ui/Messages';
import { makeTabsSortable } from '../ui/reorderTabs';
import { shareDialog } from '../ui/shareDialog';
import { makeItemsSortable } from '../ui/sortItems';
import type { ListPage } from './ListPage';

/** Your lists. Anyone you give the link of a list to keeps it together with you. */
export class OwnListPage implements ListPage {
  readonly shared = false;
  private readonly data: LocalData;
  private readonly editor: ItemEditor;
  private readonly shareSheet: ShareSheet;
  private readonly messages: Messages;
  private readonly live = new LiveLists();
  private readonly listSync: ListSync;
  private readonly deviceSync: DeviceSync;
  private selectedId: number;
  private readonly install: InstallOffer;
  private readonly adoptLanguage: (language: string) => void;
  private offline = false;
  private sharing = false;
  private redraw: ReturnType<typeof setTimeout> | undefined;

  constructor(options: {
    data: LocalData;
    editor: ItemEditor;
    shareSheet: ShareSheet;
    images: ImageProcessor;
    messages: Messages;
    install: InstallOffer;
    adoptLanguage: (language: string) => void;
  }) {
    this.install = options.install;
    this.adoptLanguage = options.adoptLanguage;
    this.data = options.data;
    this.editor = options.editor;
    this.shareSheet = options.shareSheet;
    this.messages = options.messages;
    this.selectedId = readSelectedList();
    this.listSync = new ListSync({
      lists: options.data.lists,
      store: options.data.sync,
      live: this.live,
      shrink: (picture) =>
        options.images.shrinkDataUrl(picture, {
          maxDimension: 480,
          quality: 0.7,
          mimeType: 'image/webp',
        }),
      changed: () => this.renderWhenIdle(),
    });
    this.deviceSync = new DeviceSync({
      store: options.data.device,
      lists: options.data.lists,
      listSync: this.listSync,
      live: this.live,
      isApp: isApp(),
      appSeen: (time) => this.install.appSeen(time),
      changed: () => this.renderWhenIdle(),
    });
  }

  open(): void {
    byId('add').onclick = () => this.editor.open();
    byId('clear').onclick = () => this.confirmClear();
    makeTabsSortable(byId('tabs'), (ids) => {
      void this.data.lists.reorder(ids);
      this.render();
    });
    makeItemsSortable(byId('list'), async (id, above, below) => {
      await this.data.items.move(id, above, below);
      this.changed();
    });
    byId('newList').onclick = () => this.askNewList();
    byId('renameList').onclick = () => this.askRename();
    byId('deleteList').onclick = () => this.confirmDeleteList();
    byId<HTMLButtonElement>('add').disabled = false;
    byId<HTMLButtonElement>('share').disabled = false;
    byId('listBar').hidden = false;
    this.render();
    this.keepInSync();
    this.openShortcut();
  }

  render(): void {
    const list = this.current();
    renderTabs(this.data.lists.all(), list.id, {
      name: (each) => this.nameOf(each),
      select: (id) => this.select(id),
    });
    const items = this.data.items.listAll(list.id);
    byId('deleteList').hidden = !items.length && this.data.lists.all().length === 1;
    renderList(items, {
      shared: false,
      actions: (item) => ({
        toggle: () => void this.toggle(item),
        edit: () => this.editor.open(item),
        remove: () => this.confirmDelete(item),
      }),
    });
    byId('emptyTitle').textContent = emptyText(this.nameOf(list), this.messages.lang);
    byId('listActions').hidden = false;
    this.install.render();
    byId('offlineNote').hidden = !this.offline;
  }

  /** Hold the icon on an Android home screen for "Add item"; see the manifests. */
  private openShortcut(): void {
    const url = new URL(location.href);
    if (!url.searchParams.has('add')) return;
    url.searchParams.delete('add');
    history.replaceState(null, '', url);
    this.editor.open();
  }

  shareButtonPressed(): void {
    if (this.sharing || !this.shareSheet.canShareFromHere()) return;
    const list = this.current();
    shareDialog({
      name: this.nameOf(list),
      items: this.data.items.listAll(list.id),
      messages: this.messages,
      prepare: async () => (SUPABASE.url ? this.listSync.remoteId(list.id) : null),
      send: (remoteId) => {
        this.sharing = true;
        void this.share(list, remoteId).finally(() => {
          this.sharing = false;
        });
      },
    });
  }

  /** For the suggestions while an item name is typed. */
  knownNames(): { own: string[]; onList: string[] } {
    const { items } = this.data;
    const onList = items.listUnboughtItems(this.current().id).map(({ name }) => name);
    return { own: items.names.all(), onList };
  }

  /** Shown while an item is added, which covers the tabs. */
  openList(): { name: string; remaining: number } {
    const list = this.current();
    return { name: this.nameOf(list), remaining: list.remaining };
  }

  async save({ id, name, picture }: ItemDraft): Promise<void> {
    const { items } = this.data;
    // Somebody else may have deleted the item while it was being edited.
    if (id === null || !(await items.update(id, name, picture))) {
      await items.add(this.current().id, name, picture);
    }
    this.syncNow();
  }

  /** Opens a list somebody shared, adding it to this device the first time. */
  async join(remoteId: string): Promise<boolean> {
    const known = this.data.lists.findShared(remoteId);
    if (known) {
      this.select(known.id);
      return true;
    }
    try {
      const id = await this.listSync.adopt(remoteId);
      if (typeof id !== 'number') {
        this.messages.error('sharedListGone');
        return true;
      }
      this.select(id);
      this.messages.success('joined');
      return true;
    } catch (error) {
      console.warn(error);
      this.messages.error('joinFailed');
      return false;
    }
  }

  private current(): ShoppingList {
    const { lists } = this.data;
    const list = lists.get(this.selectedId) ?? (lists.all()[0] as ShoppingList);
    this.selectedId = list.id;
    return list;
  }

  private nameOf(list: ShoppingList): string {
    return list.name || this.messages.text('defaultList');
  }

  private select(id: number): void {
    this.selectedId = id;
    rememberSelectedList(id);
    this.render();
    window.scrollTo(0, 0);
    this.syncNow();
  }

  // --- Sharing -----------------------------------------------------------

  private async share(list: ShoppingList, remoteId: string | null): Promise<void> {
    if (remoteId)
      await this.shareSheet.handOver(liveListUrl(remoteId, this.messages.lang), this.nameOf(list));
    // Without the database, a read-only copy is the next best thing.
    else await this.shareSheet.share(this.data.items.listUnboughtItems(list.id));
  }

  /** Brings in the others' changes: on opening, on coming back, and every few seconds. */
  private keepInSync(): void {
    const syncAll = () => {
      for (const list of this.data.lists.all()) this.syncNow(list.id);
      if (SUPABASE.url) void this.deviceSync.sync();
    };
    document.addEventListener('visibilitychange', async () => {
      if (document.hidden) return;
      if (await this.data.storage.changedElsewhere()) location.reload();
      else syncAll();
    });
    addEventListener('online', syncAll);
    setInterval(() => {
      if (!document.hidden) this.syncNow();
    }, SYNC_INTERVAL_MS);
    syncAll();
    if (SUPABASE.url) {
      void connectDevice(this.deviceSync, this.data.device.state()?.remoteId ?? null, {
        current: this.messages.lang,
        adopt: this.adoptLanguage,
      }).then(async (justFound) => {
        await this.deviceSync.sync();
        const arrived = this.data.lists.all().some((list) => list.remoteId);
        if (justFound && arrived) this.messages.success('appReady');
      });
    }
  }

  private syncNow(id = this.current().id): void {
    if (!SUPABASE.url) return;
    void this.listSync.sync(id).then((result) => {
      this.showConnection(result === 'offline');
      if (result === 'deleted') this.messages.error('listDeleted');
      // A new list gets its ID from the first exchange, so only now it can be passed on.
      void this.deviceSync.send();
    });
  }

  private showConnection(offline: boolean): void {
    if (offline === this.offline) return;
    this.offline = offline;
    this.renderWhenIdle();
  }

  /** Redrawing would pull a card from under the finger that is swiping it. */
  private renderWhenIdle(): void {
    clearTimeout(this.redraw);
    if (document.querySelector('.card.held, .card.drag, .lift, .tab.drag')) {
      this.redraw = setTimeout(() => this.renderWhenIdle(), 300);
    } else this.render();
  }

  // --- Items -------------------------------------------------------------

  private async toggle(item: ShoppingItem): Promise<void> {
    if (item.id !== null) await this.data.items.toggleDone(item.id);
    this.changed();
  }

  private confirmDelete(item: ShoppingItem): void {
    const question = this.messages.text('deleteConfirm', { name: item.name });
    confirmDialog(question, this.messages.text('deleteItem'), async () => {
      if (item.id !== null) await this.data.items.remove(item.id);
      this.changed();
    });
  }

  private confirmClear(): void {
    const { id, remoteId } = this.current();
    const question = this.messages.text(remoteId ? 'confirmClearLive' : 'confirmClear');
    confirmDialog(question, this.messages.text('emptyList'), async () => {
      await this.data.items.clearAll(id);
      this.changed();
    });
  }

  private changed(): void {
    this.render();
    this.syncNow();
  }

  // --- Lists -------------------------------------------------------------

  private askNewList(): void {
    listDialog({
      title: this.messages.text('newList'),
      name: '',
      missing: this.messages.text('listNameMissing'),
      isNew: true,
      submit: async (text) => {
        const remoteId = readLiveListId(text);
        if (remoteId) await this.join(remoteId);
        else this.select(await this.data.lists.create(text.slice(0, MAX_LIST_NAME).trim()));
      },
    });
  }

  private askRename(): void {
    const list = this.current();
    listDialog({
      title: this.messages.text('renameList'),
      name: this.nameOf(list),
      missing: this.messages.text('listNameMissing'),
      isNew: false,
      submit: async (text) => {
        await this.data.lists.rename(list.id, text.slice(0, MAX_LIST_NAME).trim());
        this.changed();
      },
    });
  }

  private confirmDeleteList(): void {
    const { id, name, remoteId } = this.namedCurrent();
    const removeHere = async () => {
      await this.data.lists.remove(id);
      this.select(this.current().id);
    };
    if (!remoteId) {
      const question = this.messages.text('deleteListConfirm', { name });
      confirmDialog(question, this.messages.text('deleteList'), removeHere);
      return;
    }
    const deleteForAll = async () => {
      try {
        await this.live.delete(remoteId);
        await removeHere();
      } catch (error) {
        console.warn(error);
        this.messages.error('deleteListFailed');
      }
    };
    confirmDialog(
      this.messages.text('deleteLiveConfirm', { name }),
      this.messages.text('deleteForAll'),
      deleteForAll,
      { label: this.messages.text('removeHere'), choose: removeHere },
    );
  }

  private namedCurrent(): ShoppingList {
    const list = this.current();
    return { ...list, name: this.nameOf(list) };
  }
}

function readSelectedList(): number {
  try {
    return Number(localStorage.getItem(SELECTED_LIST_STORAGE_KEY));
  } catch {
    return 0;
  }
}

function rememberSelectedList(id: number): void {
  try {
    localStorage.setItem(SELECTED_LIST_STORAGE_KEY, String(id));
  } catch {
    // Then the first list opens next time.
  }
}
