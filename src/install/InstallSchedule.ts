const DAY_MS = 86_400_000;
/** A new visit starts after a break, not with every reload. */
const BREAK_MS = 30 * 60_000;
const WAIT_DAYS = 7;
const MOST_OFFERS = 2;
const ITEMS_BEFORE = 3;
/** Shown on this many days without an answer counts as "no". */
const IGNORED_DAYS = 3;

interface History {
  visits: number;
  lastSeen: number;
  /** Items added on this device. */
  added: number;
  closed: number;
  waitUntil: number;
  /** Days on which the current offer was on the screen. */
  shown: string[];
  installed: boolean;
}

const START: History = {
  visits: 0,
  lastSeen: 0,
  added: 0,
  closed: 0,
  waitUntil: 0,
  shown: [],
  installed: false,
};

/** Decides when to suggest the home screen: not at first sight, and at most twice. */
export class InstallSchedule {
  private readonly history: History;
  private readonly save: (text: string) => void;

  constructor(saved: string | null, save: (text: string) => void) {
    this.history = { ...START, ...parse(saved) };
    this.save = save;
  }

  visit(now: number): void {
    if (now - this.history.lastSeen > BREAK_MS) this.history.visits++;
    this.history.lastSeen = now;
    // Looked at on several days and never answered: leave it at that for now.
    if (this.history.shown.length >= IGNORED_DAYS) this.close(now);
    this.store();
  }

  itemAdded(): void {
    this.history.added++;
    this.store();
  }

  shouldOffer(now: number): boolean {
    const { installed, closed, waitUntil, visits, added } = this.history;
    if (installed || closed >= MOST_OFFERS || now < waitUntil) return false;
    return visits > 1 || added >= ITEMS_BEFORE;
  }

  shown(now: number): void {
    const day = new Date(now).toDateString();
    if (this.history.shown.includes(day)) return;
    this.history.shown.push(day);
    this.store();
  }

  close(now: number): void {
    this.history.closed++;
    this.history.waitUntil = now + WAIT_DAYS * DAY_MS;
    this.history.shown = [];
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
    return history && Array.isArray(history.shown) ? history : {};
  } catch {
    return {};
  }
}
