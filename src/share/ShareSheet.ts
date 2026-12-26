import type { SharedItem } from '../domain/ShoppingItem';
import type { ImageProcessor } from '../media/ImageProcessor';
import type { Messages } from '../ui/Messages';
import { SharedListLink } from './SharedListLink';
import { createShareUrl } from './shortLinks';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/** Turns items into a link and hands it to the system share menu or the clipboard. */
export class ShareSheet {
  private readonly links = new SharedListLink();
  private readonly images: ImageProcessor;
  private readonly messages: Messages;
  /** A link that is ready but couldn't be handed over yet. */
  private pending: { key: string; url: string } | null = null;

  constructor(images: ImageProcessor, messages: Messages) {
    this.images = images;
    this.messages = messages;
  }

  async share(items: SharedItem[]): Promise<void> {
    if (!items.length) return this.messages.error('shareEmpty');
    if (LOCAL_HOSTS.includes(location.hostname)) {
      return this.messages.error('shareRequiresHostedSite');
    }

    const key = JSON.stringify(items);
    let url = this.pending?.key === key ? this.pending.url : null;
    this.pending = null;
    if (!url) {
      url = await this.createLink(items);
      if (!url) return;
    }
    await this.handOver(key, url);
  }

  private async createLink(items: SharedItem[]): Promise<string | null> {
    try {
      const result = await createShareUrl(await this.shrinkPictures(items), this.links);
      if (result.withoutPictures) this.messages.error('shareNoPictures');
      return result.url;
    } catch (error) {
      if (error instanceof RangeError) this.messages.error('shareTooLarge');
      else if (error instanceof Error && error.message === 'UNREADABLE_IMAGE') {
        this.messages.error('sharePicturesFailed');
      } else throw error;
      return null;
    }
  }

  /** The more items there are, the smaller each picture has to be. */
  private async shrinkPictures(items: SharedItem[]): Promise<SharedItem[]> {
    const maxDimension = items.length <= 12 ? 480 : items.length <= 35 ? 280 : 160;
    const shrunk: SharedItem[] = [];
    for (const item of items) {
      const picture = item.picture
        ? await this.images.shrinkDataUrl(item.picture, {
            maxDimension,
            quality: 0.7,
            mimeType: 'image/webp',
          })
        : null;
      shrunk.push({ name: item.name, picture });
    }
    return shrunk;
  }

  private async handOver(key: string, url: string): Promise<void> {
    try {
      if (navigator.share) await navigator.share({ title: this.messages.text('title'), url });
      else {
        await navigator.clipboard.writeText(url);
        this.messages.success('copyMessage');
      }
    } catch (error) {
      const { name } = error as Error;
      // iPhone can refuse to open the share menu after the upload: the next tap uses the ready link
      if (name === 'NotAllowedError') {
        this.pending = { key, url };
        this.messages.success('shareReady');
      } else if (name !== 'AbortError') this.messages.error('shareFailed');
    }
  }
}
