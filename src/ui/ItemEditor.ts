import type { ShoppingItem } from '../domain/ShoppingItem';
import type { ImageProcessor } from '../media/ImageProcessor';
import type { PictureSuggestService } from '../media/PictureSuggestService';
import { byId } from './dom';
import { listLabel } from './ListTabs';
import type { Messages } from './Messages';
import { NameSuggestions } from './NameSuggestions';
import { PictureSuggestions } from './PictureSuggestions';
import { askToFill, clearHint } from './requiredField';

export interface ItemDraft {
  /** Null for a new item. */
  id: number | null;
  name: string;
  picture: string | null;
}

/** The dialog for adding and editing an item. */
export class ItemEditor {
  private editingId: number | null = null;
  private picture: string | null = null;
  private readonly suggestions: PictureSuggestions;
  private readonly names: NameSuggestions;
  private readonly images: ImageProcessor;
  private readonly messages: Messages;
  private readonly openList: () => { name: string; remaining: number } | null;
  private readonly save: (draft: ItemDraft) => Promise<void>;
  private readonly saved: () => void;

  constructor(options: {
    pictures: PictureSuggestService;
    images: ImageProcessor;
    messages: Messages;
    language: () => string;
    /** Names to suggest: used before, and still to buy on the open list. */
    knownNames: () => { own: string[]; onList: string[] };
    /** The list a new item goes to. */
    openList: () => { name: string; remaining: number } | null;
    save: (draft: ItemDraft) => Promise<void>;
    /** Called once the dialog is closed, so the list can be redrawn. */
    saved: () => void;
  }) {
    this.images = options.images;
    this.messages = options.messages;
    this.openList = options.openList;
    this.save = options.save;
    this.saved = options.saved;
    this.suggestions = new PictureSuggestions({
      ...options,
      onPick: (dataUrl) => {
        this.setPicture(dataUrl);
        void this.submit();
      },
    });
    this.names = new NameSuggestions({
      ...options,
      onPick: (name) => {
        // Closes the keyboard, which covers the pictures, and ends what is being composed.
        this.nameInput.blur();
        this.nameInput.value = name;
        this.proceed();
      },
    });
  }

  private get dialog(): HTMLDialogElement {
    return byId<HTMLDialogElement>('editor');
  }

  private get nameInput(): HTMLInputElement {
    return byId<HTMLInputElement>('entry');
  }

  private get photoInput(): HTMLInputElement {
    return byId<HTMLInputElement>('photo');
  }

  open(item: ShoppingItem | null = null): void {
    this.editingId = item ? item.id : null;
    const title = byId('title');
    title.textContent = this.messages.text(item ? 'editItem' : 'addItem');
    title.hidden = !item;
    this.showList(item ? null : this.openList());
    byId<HTMLFormElement>('form').reset();
    this.nameInput.value = item ? item.name : '';
    clearHint(this.nameInput);
    byId<HTMLButtonElement>('save').disabled = false;
    this.setPicture(item ? item.picture : null);
    this.names.start();
    this.dialog.showModal();
  }

  private showList(list: { name: string; remaining: number } | null): void {
    const label = byId('editorList');
    label.hidden = !list;
    label.replaceChildren(...(list ? listLabel(list.name, list.remaining) : []));
  }

  resetSuggestions(): void {
    this.suggestions.reset();
    this.names.clear();
  }

  bindEvents(): void {
    this.photoInput.onchange = () => void this.loadPhoto();
    byId('form').onsubmit = (event) => {
      event.preventDefault();
      this.proceed();
    };
    this.nameInput.oninput = () => {
      this.suggestions.reset();
      // Someone who changes an item knows what it should be called.
      if (this.editingId === null) this.names.show(this.nameInput.value);
    };
    byId('retry').onclick = () => {
      const name = this.nameInput.value.trim();
      if (name) void this.suggestions.search(name);
    };
    this.dialog.onclose = () => this.suggestions.reset();
    byId('cancel').onclick = () => this.dialog.close();
    byId('nopic').onclick = () => {
      this.photoInput.value = '';
      this.setPicture(null);
    };
  }

  /** What Save does. The first time without a picture, it offers some instead. */
  private proceed(): void {
    this.names.clear();
    const name = this.nameInput.value.trim();
    if (!name) askToFill(this.nameInput, this.messages.text('itemNameMissing'));
    else if (!this.picture && !this.suggestions.asked) void this.suggestions.search(name);
    else void this.submit();
  }

  private setPicture(dataUrl: string | null): void {
    this.suggestions.reset();
    this.picture = dataUrl;
    const preview = byId<HTMLImageElement>('preview');
    preview.hidden = byId('nopic').hidden = !dataUrl;
    if (dataUrl) preview.src = dataUrl;
  }

  private async loadPhoto(): Promise<void> {
    const file = this.photoInput.files?.[0];
    if (!file) return;
    this.suggestions.reset();
    const saveButton = byId<HTMLButtonElement>('save');
    saveButton.disabled = true;
    try {
      this.setPicture(await this.images.loadFileAsDataUrl(file));
    } catch {
      this.messages.error('badPicture');
    } finally {
      saveButton.disabled = false;
    }
  }

  private async submit(): Promise<void> {
    const name = this.nameInput.value.trim();
    if (!name) return askToFill(this.nameInput, this.messages.text('itemNameMissing'));
    await this.save({ id: this.editingId, name, picture: this.picture });
    this.dialog.close();
    this.saved();
  }
}
