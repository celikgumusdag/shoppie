import type { SharedItem } from '../domain/ShoppingItem';
import type { ImageProcessor } from '../media/ImageProcessor';
import type { Messages } from '../ui/Messages';
import { SharedListLink } from './SharedListLink';
import { createCopyLink } from './shortLinks';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/** Hands links to the system share menu or the clipboard, and makes read-only copies. */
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

  /** Links to a development server wouldn't work for anyone else. */
  canShareFromHere(): boolean {
    const local = LOCAL_HOSTS.includes(location.hostname);
    if (local) this.messages.error('shareRequiresHostedSite');
    return !local;
  }

  /** Shares a read-only copy of the items, for when live lists aren't available. */
  async share(items: SharedItem[]): Promise<void> {
    if (!items.length) return this.messages.error('shareEmpty');

    const key = JSON.stringify(items);
    let url = this.pending?.key === key ? this.pending.url : null;
    this.pending = null;
    if (!url) {
      url = await this.createLink(items);
      if (!url) return;
    }
    const result = await this.handOver(url, this.messages.text('title'));
    if (result === 'refused') this.pending = { key, url };
    if (result === 'shared') this.messages.error('shareAsCopy');
  }

  private async createLink(items: SharedItem[]): Promise<string | null> {
    try {
      return createCopyLink(await this.shrinkPictures(items), this.links);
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

  async handOver(url: string, title: string): Promise<'shared' | 'refused' | 'failed'> {
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        this.messages.success('copyMessage');
      }
      return 'shared';
    } catch (error) {
      const { name } = error as Error;
      // iPhone can refuse to open the share menu after the upload: the next tap uses the ready link
      if (name === 'NotAllowedError') {
        this.messages.success('shareReady');
        return 'refused';
      }
      if (name !== 'AbortError') this.messages.error('shareFailed');
      return 'failed';
    }
  }
}
