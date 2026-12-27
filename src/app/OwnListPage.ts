import { SELECTED_LIST_STORAGE_KEY, SYNC_INTERVAL_MS } from '../config';
import type { LocalData } from '../data/openLocalData';
import type { ShoppingItem } from '../domain/ShoppingItem';
import type { ShoppingList } from '../domain/ShoppingList';
import type { ImageProcessor } from '../media/ImageProcessor';
import { ListSync } from '../share/ListSync';
import { LiveLists, liveListUrl, readLiveListId } from '../share/LiveLists';
import type { ShareSheet } from '../share/ShareSheet';
import { confirmDialog } from '../ui/confirmDialog';
import { byId } from '../ui/dom';
import type { ItemDraft, ItemEditor } from '../ui/ItemEditor';
import { renderList } from '../ui/ListRenderer';
import { renderTabs } from '../ui/ListTabs';
import { listDialog } from '../ui/listDialog';
import type { Messages } from '../ui/Messages';
import type { ListPage } from './ListPage';

const MAX_LIST_NAME = 40;

/** Your lists, including the ones you keep together with others. */
export class OwnListPage implements ListPage {
  readonly shared = false;
  private readonly data: LocalData;
  private readonly editor: ItemEditor;
  private readonly shareSheet: ShareSheet;
  private readonly messages: Messages;
  private readonly live = new LiveLists();
  private readonly listSync: ListSync;
  private selectedId: number;
  private offline = false;
  private sharing = false;
  private redraw: ReturnType<typeof setTimeout> | undefined;

  constructor(options: {
    data: LocalData;
    editor: ItemEditor;
    shareSheet: ShareSheet;
    images: ImageProcessor;
    messages: Messages;
  }) {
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
  }

  open(): void {
    byId('add').onclick = () => this.editor.open();
    byId('clear').onclick = () => this.confirmClear();
    byId('newList').onclick = () => this.askNewList();
    byId('renameList').onclick = () => this.askRename();
    byId('deleteList').onclick = () => this.confirmDeleteList();
    byId<HTMLButtonElement>('add').disabled = false;
    byId<HTMLButtonElement>('share').disabled = false;
    byId('listBar').hidden = false;
    this.render();
    this.keepInSync();
  }

  render(): void {
    const list = this.current();
    renderTabs(this.data.lists.all(), list.id, {
      name: (each) => this.nameOf(each),
      sharedLabel: this.messages.text('liveList'),
      select: (id) => this.select(id),
    });
    renderList(this.data.items.listAll(list.id), {
      shared: false,
      actions: (item) => ({
        toggle: () => void this.toggle(item),
        edit: () => this.editor.open(item),
        remove: () => this.confirmDelete(item),
      }),
    });
    byId('listActions').hidden = false;
    const note = byId('liveNote');
    note.hidden = !list.remoteId;
    note.textContent = this.messages.text(this.offline ? 'liveOffline' : 'liveNote');
  }

  shareButtonPressed(): void {
    if (this.sharing) return;
    this.sharing = true;
    void this.share().finally(() => {
      this.sharing = false;
    });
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
      const update = await this.live.sync(remoteId, 0);
      if (!update || update === 'deleted') {
        this.messages.error('sharedListGone');
        return true;
      }
      const id = await this.data.lists.create(update.name, remoteId);
      await this.data.sync.receive(id, { items: [], name: null }, update);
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

  private async share(): Promise<void> {
    if (!this.shareSheet.canShareFromHere()) return;
    const list = this.current();
    const name = this.nameOf(list);
    let remoteId = list.remoteId;
    if (!remoteId) {
      try {
        remoteId = await this.live.create(name);
      } catch (error) {
        // Without the database, a read-only copy is the next best thing.
        console.warn(error);
        await this.shareSheet.share(this.data.items.listUnboughtItems(list.id));
        return;
      }
      await this.data.lists.startSharing(list.id, remoteId, name);
      this.render();
      const result = await this.listSync.sync(list.id);
      this.showConnection(result === 'offline');
      if (result !== 'done') return this.messages.error('shareFailed');
    }
    await this.shareSheet.handOver(liveListUrl(remoteId), name);
  }

  /** Brings in the others' changes: on opening, on coming back, and every few seconds. */
  private keepInSync(): void {
    const syncAll = () => {
      for (const list of this.data.lists.all()) if (list.remoteId) this.syncNow(list.id);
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
  }

  private syncNow(id = this.current().id): void {
    if (!this.data.lists.get(id)?.remoteId) return;
    void this.listSync.sync(id).then((result) => {
      this.showConnection(result === 'offline');
      if (result === 'gone') this.messages.error('noLongerShared');
      if (result === 'deleted') this.messages.error('listDeleted');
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
    if (document.querySelector('.card.held, .card.drag')) {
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
      isNew: true,
      submit: async (text) => {
        const remoteId = readLiveListId(text);
        if (remoteId) await this.join(remoteId);
        else this.select(await this.data.lists.create(text.slice(0, MAX_LIST_NAME)));
      },
    });
  }

  private askRename(): void {
    const list = this.current();
    listDialog({
      title: this.messages.text('renameList'),
      name: this.nameOf(list),
      isNew: false,
      submit: async (text) => {
        await this.data.lists.rename(list.id, text);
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
