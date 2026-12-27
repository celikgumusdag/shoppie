const KEY_BYTES = 16;
const IV_BYTES = 12;

/**
 * Encrypts what a shared list says (AES-GCM), so that only people with the link can
 * read it. The key is part of the link and never goes to the server.
 */
export class ListCipher {
  private readonly key: Promise<CryptoKey>;

  static newKey(): string {
    return toBase64(crypto.getRandomValues(new Uint8Array(KEY_BYTES)))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replaceAll('=', '');
  }

  constructor(key: string) {
    const bytes = fromBase64(key.replaceAll('-', '+').replaceAll('_', '/'));
    this.key = crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
  }

  /** `place` ties the result to one spot: moved to another one, it won't open. */
  async encrypt(text: string, place: string): Promise<string> {
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const sealed = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(place) },
      await this.key,
      new TextEncoder().encode(text),
    );
    const result = new Uint8Array(IV_BYTES + sealed.byteLength);
    result.set(iv);
    result.set(new Uint8Array(sealed), IV_BYTES);
    return toBase64(result);
  }

  async decrypt(sealed: string, place: string): Promise<string> {
    const bytes = fromBase64(sealed);
    const text = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: bytes.slice(0, IV_BYTES),
        additionalData: new TextEncoder().encode(place),
      },
      await this.key,
      bytes.slice(IV_BYTES),
    );
    return new TextDecoder().decode(text);
  }
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  // In parts: a picture is too long to pass as separate arguments.
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
}
