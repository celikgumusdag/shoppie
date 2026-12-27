import { LANGUAGE_STORAGE_KEY } from '../config';
import { byId } from './dom';
import { FLAGS } from './flags';

/** The flag button and its menu. The hidden `#lang` select holds the choice. */
export class LanguageMenu {
  private readonly select = byId<HTMLSelectElement>('lang');
  private readonly menu = byId('langMenu');
  private readonly toggle = byId('langToggle');

  get language(): string {
    return this.select.value;
  }

  init(onChange: () => void): void {
    this.restore();
    this.showFlag();
    this.toggle.onclick = () => this.toggleMenu();
    for (const button of this.menu.querySelectorAll<HTMLButtonElement>('[data-lang]')) {
      button.onclick = () => {
        this.select.value = button.dataset.lang ?? 'en';
        this.showFlag();
        onChange();
        this.remember();
        this.close();
        this.toggle.focus();
      };
    }
    document.addEventListener('click', (event) => {
      if (!byId('langbox').contains(event.target as Node)) this.close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      this.close();
      this.toggle.focus();
    });
  }

  private toggleMenu(): void {
    const open = this.menu.hidden;
    this.menu.hidden = !open;
    this.toggle.setAttribute('aria-expanded', String(open));
    if (open) this.menu.querySelector<HTMLElement>(`[data-lang="${this.language}"]`)?.focus();
  }

  private close(): void {
    this.menu.hidden = true;
    this.toggle.setAttribute('aria-expanded', 'false');
  }

  private showFlag(): void {
    byId('flag').innerHTML = FLAGS[this.language] || FLAGS.en || '';
  }

  private restore(): void {
    let chosen: string | null = null;
    try {
      chosen = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    } catch {}
    // Somebody new starts in the language of the link they were sent.
    this.select.value = chosen || document.documentElement.lang;
    if (!this.select.value) this.select.value = 'en';
    if (!chosen && this.select.value !== 'en') this.remember();
  }

  private remember(): void {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, this.language);
    } catch {}
  }
}
