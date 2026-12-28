import { INSTALL_STORAGE_KEY } from '../config';
import { byId } from '../ui/dom';
import type { Messages } from '../ui/Messages';
import { installGuide } from './installGuide';
import { safariLayout } from './iphone';

/** Without a sign of the app for this long, it counts as removed. */
const SILENT_MS = 3 * 86_400_000;

/** Chrome's own window for adding a site to the home screen. It opens once per event. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface Saved {
  /** When somebody last started to add an item or a list in the browser. */
  usedAt: number;
  /** When there was last a sign that Shoppie is on the home screen; 0 for none. */
  appSeen: number;
}

/**
 * Asks to put Shoppie on the home screen, in a strip above the list. It appears once
 * somebody starts to add an item or a list, and stays until Shoppie really is there.
 *
 * No browser simply says whether that is so. The app leaves a sign whenever it is open:
 * in the storage it shares with the browser on Android, through DeviceSync on an iPhone.
 */
export class InstallOffer {
  private readonly messages: Messages;
  private readonly app = isApp();
  private readonly safari = safariLayout(navigator.userAgent, navigator.maxTouchPoints);
  private readonly android = isAndroid();
  private prompt: InstallPromptEvent | null = null;
  private started = false;

  constructor(messages: Messages) {
    this.messages = messages;
    if (this.app) {
      this.appSeen(Date.now());
      return;
    }
    byId('installAdd').onclick = () => void this.install();
    for (const id of ['add', 'newList']) {
      byId(id).addEventListener('click', () => this.save({ usedAt: Date.now() }));
    }
    if (this.android) this.watchAndroid();
  }

  /** Called whenever somebody's own lists are drawn. */
  render(): void {
    this.started = true;
    this.show();
  }

  appSeen(time: number): void {
    if (time > read().appSeen) this.save({ appSeen: time });
  }

  private show(): void {
    // Not on a list that somebody can only look at, and not before the lists are there.
    if (!this.started) return;
    const { usedAt, appSeen } = read();
    const possible = !this.app && Boolean(this.safari || this.android);
    byId('install').hidden = !possible || usedAt - appSeen < SILENT_MS;
    byId('installAdd').textContent = this.messages.text(this.safari ? 'installHow' : 'installAdd');
  }

  private watchAndroid(): void {
    addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.prompt = event as InstallPromptEvent;
      // Chrome only sends this while Shoppie isn't there, so also once it was removed.
      this.save({ appSeen: 0 });
    });
    addEventListener('appinstalled', () => this.appSeen(Date.now()));
    // An empty answer means little: some browsers don't recognize what they added.
    const check = async () => {
      if (await isInstalled()) this.appSeen(Date.now());
    };
    void check();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void check();
      this.show();
    });
  }

  private async install(): Promise<void> {
    const { prompt, safari } = this;
    if (!prompt) {
      // Without the window, or before Chrome is ready for it, the browser's menu has it.
      installGuide(safari, this.messages, safari ? null : () => this.appSeen(Date.now()));
      return;
    }
    // Used up after this; Chrome sends a new event when it can be asked again.
    this.prompt = null;
    const { outcome } = await prompt.prompt();
    if (outcome === 'accepted') this.appSeen(Date.now());
  }

  private save(change: Partial<Saved>): void {
    try {
      // Read again, because another tab or the app may have written in the meantime.
      localStorage.setItem(INSTALL_STORAGE_KEY, JSON.stringify({ ...read(), ...change }));
    } catch {
      // Without storage there are no lists to come back to either.
    }
    this.show();
  }
}

/** Whether this is Shoppie on the home screen already, rather than in a browser. */
export function isApp(): boolean {
  const standalone = 'standalone' in navigator && Boolean(navigator.standalone);
  return standalone || matchMedia('(display-mode: standalone)').matches;
}

/** Phones and tablets, but not the pages inside other apps: those can't add anything. */
function isAndroid(): boolean {
  const agent = navigator.userAgent;
  if (/Android/.test(agent)) return !/; wv\)/.test(agent);
  // A tablet that asks for the desktop version of sites.
  return /X11; Linux x86_64/.test(agent) && matchMedia('(pointer: coarse)').matches;
}

/** Chrome looks whether Shoppie is on this phone, going by the manifest. */
async function isInstalled(): Promise<boolean> {
  const { getInstalledRelatedApps } = navigator as {
    getInstalledRelatedApps?: () => Promise<unknown[]>;
  };
  try {
    return Boolean((await getInstalledRelatedApps?.call(navigator))?.length);
  } catch {
    return false;
  }
}

function read(): Saved {
  try {
    const { usedAt, appSeen } = JSON.parse(localStorage.getItem(INSTALL_STORAGE_KEY) ?? '{}');
    return { usedAt: past(usedAt), appSeen: past(appSeen) };
  } catch {
    return { usedAt: 0, appSeen: 0 };
  }
}

/** A clock that was ahead for a while must not silence this until then. */
function past(time: unknown): number {
  return typeof time === 'number' && time <= Date.now() + 60_000 ? time : 0;
}
