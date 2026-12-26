export interface ShrinkOptions {
  maxDimension?: number;
  quality?: number;
  mimeType?: string;
}

/** Makes pictures small enough to store and share. */
export class ImageProcessor {
  private readonly defaults: Required<ShrinkOptions>;

  constructor({ maxDimension = 600, quality = 0.75, mimeType = 'image/jpeg' }: ShrinkOptions = {}) {
    this.defaults = { maxDimension, quality, mimeType };
  }

  shrinkImageElement(img: HTMLImageElement, options: ShrinkOptions = {}): string {
    const { maxDimension, quality, mimeType } = { ...this.defaults, ...options };
    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('UNREADABLE_IMAGE');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL(mimeType, quality);
    // Browsers without a WebP encoder silently hand back a PNG.
    return dataUrl.startsWith(`data:${mimeType};base64,`)
      ? dataUrl
      : canvas.toDataURL('image/jpeg', quality);
  }

  async shrinkDataUrl(dataUrl: string, options?: ShrinkOptions): Promise<string> {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      throw new Error('UNREADABLE_IMAGE');
    }
    return this.shrinkImageElement(await loadImage(dataUrl), options);
  }

  async loadFileAsDataUrl(file: Blob): Promise<string> {
    const url = URL.createObjectURL(file);
    try {
      return this.shrinkImageElement(await loadImage(url));
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('UNREADABLE_IMAGE'));
    image.src = src;
  });
}
