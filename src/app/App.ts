import { openRepository } from '../data/openRepository';
import type { SharedItem } from '../domain/ShoppingItem';
import { ImageProcessor } from '../media/ImageProcessor';
import { PictureSuggestService } from '../media/PictureSuggestService';
import { SharedListLink } from '../share/SharedListLink';
import { ShareSheet } from '../share/ShareSheet';
import { readShortLink } from '../share/shortLinks';
import { byId } from '../ui/dom';
import { ItemEditor } from '../ui/ItemEditor';
import { LanguageMenu } from '../ui/LanguageMenu';
import { localize } from '../ui/localize';
import { Messages } from '../ui/Messages';
import type { ListPage } from './ListPage';
import { OwnListPage } from './OwnListPage';
import { SharedListPage } from './SharedListPage';

/** Composition root: builds the parts and opens the page the address asks for. */
export class App {
  private readonly languageMenu = new LanguageMenu();
  private readonly language = () => this.languageMenu.language;
  private readonly messages = new Messages(this.language);
  private readonly images = new ImageProcessor();
  private readonly editor = new ItemEditor({
    pictures: new PictureSuggestService(),
    images: this.images,
    messages: this.messages,
    language: this.language,
    save: async (draft) => this.ownList?.save(draft),
    saved: () => this.ownList?.render(),
  });
  private page: ListPage | null = null;
  private ownList: OwnListPage | null = null;

  async start(): Promise<void> {
    this.editor.bindEvents();
    byId('share').onclick = () => this.page?.shareButtonPressed();
    this.languageMenu.init(() => this.languageChanged());
    this.localize();

    let snapshot: SharedItem[] | null;
    try {
      snapshot = (await readShortLink()) ?? new SharedListLink().read();
    } catch (error) {
      if (!(error instanceof TypeError || error instanceof RangeError)) throw error;
      this.showBrokenLink(error instanceof RangeError ? 'shareTooLarge' : 'invalidSharedList');
      return;
    }

    if (snapshot) this.openSharedList(snapshot);
    else await this.openOwnList();
  }

  private openSharedList(snapshot: SharedItem[]): void {
    const page = new SharedListPage(snapshot, this.messages);
    this.page = page;
    this.localize();
    page.open();
  }

  private async openOwnList(): Promise<void> {
    try {
      const repository = await openRepository(() => this.messages.error('saveFailed'));
      // Asks the browser not to clear the list when space runs low.
      void navigator.storage?.persist?.();
      const shareSheet = new ShareSheet(this.images, this.messages);
      this.ownList = new OwnListPage(repository, this.editor, shareSheet, this.messages);
      this.page = this.ownList;
      this.ownList.open();
    } catch {
      byId('count').textContent = this.messages.text('openFailed');
    }
  }

  private localize(): void {
    localize(this.language(), this.page?.shared ?? false);
  }

  private languageChanged(): void {
    this.localize();
    this.editor.resetSuggestions();
    this.page?.render();
  }

  private showBrokenLink(message: 'shareTooLarge' | 'invalidSharedList'): void {
    byId('count').textContent = this.messages.text(message);
    byId('list').replaceChildren();
    byId('empty').hidden = byId('clear').hidden = byId('hint').hidden = true;
    byId('add').hidden = byId('share').hidden = byId('langbox').hidden = true;
  }
}
