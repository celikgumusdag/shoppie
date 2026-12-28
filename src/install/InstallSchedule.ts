const DAY_MS = 86_400_000;
const WAIT_DAYS = 7;
/** Somebody with a list of their own: Shoppie is for them, so it asks early and again. */
const OWN = { items: 2, offers: 3 } as const;
/** Somebody who only opened a link: only once they keep coming back, and just once. */
const GUEST = { days: 3, offers: 1 } as const;

interface History {
  /** Days on which Shoppie was opened. */
  days: number;
  lastDay: string;
  /** Items added to lists that were made on this device. */
  added: number;
  closed: number;
  waitUntil: number;
  installed: boolean;
}

const START: History = {
  days: 0,
  lastDay: '',
  added: 0,
  closed: 0,
  waitUntil: 0,
  installed: false,
};

/** Decides when to suggest the home screen, and to whom. It stays until it is answered. */
export class InstallSchedule {
  private readonly history: History;
  private readonly save: (text: string) => void;

  constructor(saved: string | null, save: (text: string) => void) {
    this.history = { ...START, ...parse(saved) };
    this.save = save;
  }

  visit(now: number): void {
    const day = new Date(now).toDateString();
    if (day === this.history.lastDay) return;
    this.history.lastDay = day;
    this.history.days++;
    this.store();
  }

  ownItemAdded(): void {
    this.history.added++;
    this.store();
  }

  offer(now: number): 'own' | 'guest' | null {
    const { installed, closed, waitUntil, days, added } = this.history;
    if (installed || now < waitUntil) return null;
    if (added >= OWN.items) return closed < OWN.offers ? 'own' : null;
    return days >= GUEST.days && closed < GUEST.offers ? 'guest' : null;
  }

  close(now: number): void {
    this.history.closed++;
    this.history.waitUntil = now + WAIT_DAYS * DAY_MS;
    this.store();
  }

  installed(): void {
    this.history.installed = true;
    this.store();
  }

  private store(): void {
    this.save(JSON.stringify(this.history));
  }
}

function parse(saved: string | null): Partial<History> {
  try {
    const history = JSON.parse(saved ?? '{}');
    return history && typeof history === 'object' ? history : {};
  } catch {
    return {};
  }
}
