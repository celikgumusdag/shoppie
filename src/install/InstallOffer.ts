import { INSTALL_STORAGE_KEY } from '../config';
import { byId } from '../ui/dom';
import type { Messages } from '../ui/Messages';
import { InstallSchedule } from './InstallSchedule';
import { installGuide } from './installGuide';
import { safariLayout } from './iphone';

/** Chrome's own window for adding a site to the home screen. It opens once per event. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Suggests the home screen in a strip above the list and, for later, in the language
 * menu. Android then opens a window of its own; on an iPhone Shoppie shows where to tap.
 * Elsewhere it stays hidden.
 */
export class InstallOffer {
  private readonly schedule = new InstallSchedule(read(), write);
  private readonly messages: Messages;
  private readonly safari =
    'standalone' in navigator && !navigator.standalone
      ? safariLayout(navigator.userAgent, navigator.maxTouchPoints)
      : null;
  private prompt: InstallPromptEvent | null = null;

  constructor(messages: Messages) {
    this.messages = messages;
    if (!/Android/i.test(navigator.userAgent)) return;
    addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.prompt = event as InstallPromptEvent;
      this.render();
    });
    addEventListener('appinstalled', () => {
      this.prompt = null;
      this.installed();
    });
  }

  /** On an iPhone the app itself lets Safari know, see DeviceSync. */
  installed(): void {
    this.schedule.installed();
    this.render();
  }

  /** Called once somebody's own lists are on the screen. */
  start(): void {
    this.schedule.visit(Date.now());
    byId('installAdd').onclick = () => void this.install(() => this.close());
    // Looking it up in the menu and leaving again says nothing about the strip.
    byId('installMenu').onclick = () => void this.install(() => {});
    byId('installClose').onclick = () => this.close();
    this.render();
  }

  itemAdded(): void {
    this.schedule.itemAdded();
    this.render();
  }

  render(): void {
    const now = Date.now();
    const offer = this.possible && this.schedule.shouldOffer(now);
    byId('install').hidden = !offer;
    byId('installMenu').hidden = !this.possible;
    byId('installAdd').textContent = this.messages.text(this.safari ? 'installHow' : 'installAdd');
    if (offer) this.schedule.shown(now);
  }

  private get possible(): boolean {
    return Boolean(this.prompt || this.safari);
  }

  private close(): void {
    this.schedule.close(Date.now());
    this.render();
  }

  private async install(declined: () => void): Promise<void> {
    const { prompt, safari } = this;
    if (safari) installGuide(safari, this.messages, declined);
    if (!prompt) return;
    // Used up after this; Chrome sends a new event when it can be asked again.
    this.prompt = null;
    const { outcome } = await prompt.prompt();
    if (outcome === 'accepted') this.schedule.installed();
    else declined();
    this.render();
  }
}

function read(): string | null {
  try {
    return localStorage.getItem(INSTALL_STORAGE_KEY);
  } catch {
    return null;
  }
}

function write(text: string): void {
  try {
    localStorage.setItem(INSTALL_STORAGE_KEY, text);
  } catch {
    // Then it is forgotten after this visit.
  }
}
