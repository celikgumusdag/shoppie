import { TOAST_MS } from '../config';
import { type MessageKey, t } from '../i18n';
import { byId } from './dom';

/** Translated texts and the toast that shows them. */
export class Messages {
  private readonly language: () => string;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(language: () => string) {
    this.language = language;
  }

  get lang(): string {
    return this.language();
  }

  text(key: MessageKey, vars?: Record<string, string | number>): string {
    return t(this.language(), key, vars);
  }

  error(key: MessageKey): void {
    this.toast(key, '');
  }

  success(key: MessageKey): void {
    this.toast(key, 'ok');
  }

  private toast(key: MessageKey, className: string): void {
    const element = byId('toast');
    element.className = className;
    element.textContent = this.text(key);
    element.hidden = false;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      element.hidden = true;
    }, TOAST_MS);
  }
}
