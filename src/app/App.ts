import { StaleError } from '../data/IndexedDbStorage';
import { openLocalData } from '../data/openLocalData';
import type { SharedItem } from '../domain/ShoppingItem';
import { InstallOffer } from '../install/InstallOffer';
import { ImageProcessor } from '../media/ImageProcessor';
import { PictureSuggestService } from '../media/PictureSuggestService';
import { passOnLanguage } from '../share/deviceKey';
import { readLiveListId } from '../share/LiveLists';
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
    knownNames: () => this.ownList?.knownNames() ?? { own: [], onList: [] },
    openList: () => this.ownList?.openList() ?? null,
    save: async (draft) => this.ownList?.save(draft),
    saved: () => this.ownList?.render(),
  });
  // From the start, because the browser announces only once that Shoppie can be added.
  private readonly install = new InstallOffer(this.messages);
  private page: ListPage | null = null;
  private ownList: OwnListPage | null = null;

  async start(): Promise<void> {
    this.editor.bindEvents();
    byId('share').onclick = () => this.page?.shareButtonPressed();
    this.languageMenu.init(() => {
      this.languageChanged();
      void passOnLanguage(this.language());
    });
    this.localize();
    // A link opened in this same tab only changes the part after the #.
    addEventListener('hashchange', () => location.reload());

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
      const data = await openLocalData((error) => {
        if (error instanceof StaleError) location.reload();
        else this.messages.error('saveFailed');
      });
      // Asks the browser not to clear the list when space runs low.
      void navigator.storage?.persist?.();
      const shareSheet = new ShareSheet(this.images, this.messages);
      this.ownList = new OwnListPage({
        data,
        editor: this.editor,
        shareSheet,
        images: this.images,
        messages: this.messages,
        install: this.install,
        adoptLanguage: (language) => {
          if (this.languageMenu.adopt(language)) this.languageChanged();
        },
      });
      this.page = this.ownList;
      this.ownList.open();
    } catch (error) {
      console.warn(error);
      byId('count').textContent = this.messages.text('openFailed');
      return;
    }
    await this.joinFromAddress();
  }

  /** Follows a link to a live list. The address keeps it if there is no connection yet. */
  private async joinFromAddress(): Promise<void> {
    const remoteId = readLiveListId(location.hash);
    if (remoteId && (await this.ownList?.join(remoteId))) {
      history.replaceState(null, '', location.pathname + location.search);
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
