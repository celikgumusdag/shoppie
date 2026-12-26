import type { ItemRepository } from '../data/ItemRepository';
import type { ShoppingItem } from '../domain/ShoppingItem';
import type { ShareSheet } from '../share/ShareSheet';
import { confirmDialog } from '../ui/confirmDialog';
import { byId } from '../ui/dom';
import type { ItemDraft, ItemEditor } from '../ui/ItemEditor';
import { renderList } from '../ui/ListRenderer';
import type { Messages } from '../ui/Messages';
import type { ListPage } from './ListPage';

export class OwnListPage implements ListPage {
  readonly shared = false;
  private readonly repository: ItemRepository;
  private readonly editor: ItemEditor;
  private readonly shareSheet: ShareSheet;
  private readonly messages: Messages;

  constructor(
    repository: ItemRepository,
    editor: ItemEditor,
    shareSheet: ShareSheet,
    messages: Messages,
  ) {
    this.repository = repository;
    this.editor = editor;
    this.shareSheet = shareSheet;
    this.messages = messages;
  }

  open(): void {
    byId('add').onclick = () => this.editor.open();
    byId('clear').onclick = () => this.confirmClear();
    byId<HTMLButtonElement>('add').disabled = false;
    byId<HTMLButtonElement>('share').disabled = false;
    this.render();
  }

  render(): void {
    renderList(this.repository.listAll(), {
      shared: false,
      actions: (item) => ({
        toggle: () => void this.toggle(item),
        edit: () => this.editor.open(item),
        remove: () => this.confirmDelete(item),
      }),
    });
  }

  shareButtonPressed(): void {
    void this.shareSheet.share(this.repository.listUnboughtItems());
  }

  async save({ id, name, picture }: ItemDraft): Promise<void> {
    if (id === null) await this.repository.add(name, picture);
    else await this.repository.update(id, name, picture);
  }

  private async toggle(item: ShoppingItem): Promise<void> {
    if (item.id !== null) await this.repository.toggleDone(item.id);
    this.render();
  }

  private confirmDelete(item: ShoppingItem): void {
    const question = this.messages.text('deleteConfirm', { name: item.name });
    confirmDialog(question, this.messages.text('deleteItem'), async () => {
      if (item.id !== null) await this.repository.remove(item.id);
      this.render();
    });
  }

  private confirmClear(): void {
    const question = this.messages.text('confirmClear');
    confirmDialog(question, this.messages.text('emptyList'), async () => {
      await this.repository.clearAll();
      this.render();
    });
  }
}
