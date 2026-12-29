import type { ImageProcessor } from '../media/ImageProcessor';
import type { PictureSuggestService } from '../media/PictureSuggestService';
import { byId } from './dom';
import type { Messages } from './Messages';

const TILES = 3;

/** The suggested pictures inside the item editor. */
export class PictureSuggestions {
  /** Whether a search was already started for the current name. */
  asked = false;
  private searchId = 0;
  private readonly pictures: PictureSuggestService;
  private readonly images: ImageProcessor;
  private readonly messages: Messages;
  private readonly language: () => string;
  private readonly onPick: (dataUrl: string) => void;

  constructor(options: {
    pictures: PictureSuggestService;
    images: ImageProcessor;
    messages: Messages;
    language: () => string;
    onPick: (dataUrl: string) => void;
  }) {
    this.pictures = options.pictures;
    this.images = options.images;
    this.messages = options.messages;
    this.language = options.language;
    this.onPick = options.onPick;
  }

  /** Hides the panel and drops any search still running. */
  reset(): void {
    this.searchId++;
    this.asked = false;
    byId('suggest').hidden = byId('help').hidden = true;
    byId('picks').replaceChildren();
    byId('save').textContent = this.messages.text('save');
  }

  async search(name: string): Promise<void> {
    this.reset();
    this.asked = true;
    const id = this.searchId;
    byId('suggest').hidden = false;
    byId('status').textContent = this.messages.text('searchPictures');
    byId('save').textContent = this.messages.text('saveWithoutPicture');

    try {
      const spare = await this.pictures.findPictures(name, this.language());
      if (id !== this.searchId) return;
      // Asking again would find nothing again, so there is nothing to offer but the camera above.
      if (!spare.length) {
        byId('status').textContent = this.messages.text('noPictures');
        return;
      }

      byId('status').textContent = this.messages.text('tapPicture');
      const alt = this.messages.text('suggestedPicture');
      byId('picks').replaceChildren(
        ...spare.splice(0, TILES).map((url) => this.tile(url, alt, spare, id)),
      );
    } catch {
      if (id === this.searchId) {
        this.offerHelp(this.messages.text(navigator.onLine ? 'servicesUnavailable' : 'offline'));
      }
    }
  }

  /** A tappable picture that swaps in the next spare one if it fails to load. */
  private tile(url: string, alt: string, spare: string[], id: number): HTMLButtonElement {
    const button = document.createElement('button');
    const img = document.createElement('img');
    button.type = 'button';
    img.crossOrigin = 'anonymous';
    img.alt = alt;
    img.src = url;
    img.onerror = () => {
      if (id !== this.searchId) return;
      const next = spare.shift();
      if (next !== undefined) {
        button.replaceWith(this.tile(next, alt, spare, id));
        return;
      }
      button.remove();
      if (!byId('picks').children.length) {
        this.offerHelp(this.messages.text('picturesCouldNotLoad'));
      }
    };
    button.onclick = () => {
      if (!img.complete || !img.naturalWidth) return;
      this.onPick(this.images.shrinkImageElement(img));
    };
    button.append(img);
    return button;
  }

  /** For a search that failed, which may work the next time. */
  private offerHelp(message: string): void {
    byId('status').textContent = message;
    byId('help').hidden = false;
  }
}
