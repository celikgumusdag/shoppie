export class ImageProcessor {
  constructor({ maxDimension = 600, quality = 0.75, mimeType = 'image/jpeg' } = {}) {
    this.maxDimension = maxDimension;
    this.quality = quality;
    this.mimeType = mimeType;
  }

  shrinkImageElement(
    img,
    {
      maxDimension = this.maxDimension,
      quality = this.quality,
      mimeType = this.mimeType
    } = {}
  ) {
    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL(mimeType, quality);
    return dataUrl.startsWith(`data:${mimeType};base64,`)
      ? dataUrl
      : canvas.toDataURL('image/jpeg', quality);
  }

  async shrinkDataUrl(dataUrl, options) {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      throw new Error('UNREADABLE_IMAGE');
    }
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('UNREADABLE_IMAGE'));
      image.src = dataUrl;
    });
    return this.shrinkImageElement(img, options);
  }

  loadFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const dataUrl = this.shrinkImageElement(img);
          resolve(dataUrl);
        } catch (err) {
          reject(err);
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('UNREADABLE_IMAGE'));
      };
      img.src = url;
    });
  }
}
