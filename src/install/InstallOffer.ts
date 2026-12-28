import { INSTALL_STORAGE_KEY } from '../config';
import { byId } from '../ui/dom';
import { InstallSchedule } from './InstallSchedule';

/** Chrome's own window for adding a site to the home screen. It opens once per event. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Suggests the home screen on Android, in a strip above the list and, for later, in the
 * language menu. Other browsers have no such window, so there it stays hidden.
 */
export class InstallOffer {
  private readonly schedule = new InstallSchedule(read(), write);
  private prompt: InstallPromptEvent | null = null;

  constructor() {
    if (!/Android/i.test(navigator.userAgent)) return;
    addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.prompt = event as InstallPromptEvent;
      this.render();
    });
    addEventListener('appinstalled', () => {
      this.schedule.installed();
      this.prompt = null;
      this.render();
    });
  }

  /** Called once somebody's own lists are on the screen. */
  start(): void {
    this.schedule.visit(Date.now());
    byId('installAdd').onclick = () => void this.install();
    byId('installMenu').onclick = () => void this.install();
    byId('installClose').onclick = () => this.close();
    this.render();
  }

  itemAdded(): void {
    this.schedule.itemAdded();
    this.render();
  }

  private render(): void {
    const now = Date.now();
    const offer = Boolean(this.prompt) && this.schedule.shouldOffer(now);
    byId('install').hidden = !offer;
    byId('installMenu').hidden = !this.prompt;
    if (offer) this.schedule.shown(now);
  }

  private close(): void {
    this.schedule.close(Date.now());
    this.render();
  }

  private async install(): Promise<void> {
    const { prompt } = this;
    if (!prompt) return;
    // Used up after this; Chrome sends a new event when it can be asked again.
    this.prompt = null;
    const { outcome } = await prompt.prompt();
    if (outcome === 'accepted') this.schedule.installed();
    else this.schedule.close(Date.now());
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
