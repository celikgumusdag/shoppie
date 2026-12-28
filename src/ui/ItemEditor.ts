import type { ShoppingItem } from '../domain/ShoppingItem';
import type { ImageProcessor } from '../media/ImageProcessor';
import type { PictureSuggestService } from '../media/PictureSuggestService';
import { byId } from './dom';
import type { Messages } from './Messages';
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
  private readonly images: ImageProcessor;
  private readonly messages: Messages;
  private readonly save: (draft: ItemDraft) => Promise<void>;
  private readonly saved: () => void;

  constructor(options: {
    pictures: PictureSuggestService;
    images: ImageProcessor;
    messages: Messages;
    language: () => string;
    save: (draft: ItemDraft) => Promise<void>;
    /** Called once the dialog is closed, so the list can be redrawn. */
    saved: () => void;
  }) {
    this.images = options.images;
    this.messages = options.messages;
    this.save = options.save;
    this.saved = options.saved;
    this.suggestions = new PictureSuggestions({
      ...options,
      onPick: (dataUrl) => {
        this.setPicture(dataUrl);
        void this.submit();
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
    byId<HTMLFormElement>('form').reset();
    this.nameInput.value = item ? item.name : '';
    clearHint(this.nameInput);
    byId<HTMLButtonElement>('save').disabled = false;
    this.setPicture(item ? item.picture : null);
    this.dialog.showModal();
  }

  resetSuggestions(): void {
    this.suggestions.reset();
  }

  bindEvents(): void {
    this.photoInput.onchange = () => void this.loadPhoto();
    byId('form').onsubmit = (event) => {
      event.preventDefault();
      const name = this.nameInput.value.trim();
      if (!name) return askToFill(this.nameInput, this.messages.text('itemNameMissing'));
      // The first press of Save without a picture offers some instead.
      if (!this.picture && !this.suggestions.asked) void this.suggestions.search(name);
      else void this.submit();
    };
    this.nameInput.oninput = () => this.suggestions.reset();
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
