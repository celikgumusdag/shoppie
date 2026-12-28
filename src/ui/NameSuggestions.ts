import { type NameSuggestion, suggestNames } from '../names/suggestNames';
import { createElement } from './createElement';
import { byId } from './dom';
import type { Messages } from './Messages';

const MOST = 3;
/** More than that, so that a short name can take the place of one that is too wide. */
const CANDIDATES = 6;
const CHECK =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

/**
 * The suggested names below the field. They share the row of the picture button, which
 * shrinks to its icon, so the dialog keeps its height and stays clear of the keyboard.
 */
export class NameSuggestions {
  private known: { own: string[]; onList: string[] } = { own: [], onList: [] };
  private shown = '';
  private readonly messages: Messages;
  private readonly language: () => string;
  private readonly knownNames: () => { own: string[]; onList: string[] };
  private readonly onPick: (name: string) => void;

  constructor(options: {
    messages: Messages;
    language: () => string;
    knownNames: () => { own: string[]; onList: string[] };
    onPick: (name: string) => void;
  }) {
    this.messages = options.messages;
    this.language = options.language;
    this.knownNames = options.knownNames;
    this.onPick = options.onPick;
  }

  /** Call when the dialog opens. */
  start(): void {
    this.known = this.knownNames();
    this.clear();
  }

  clear(): void {
    this.draw([]);
  }

  show(typed: string): void {
    this.draw(suggestNames({ typed, language: this.language(), ...this.known, limit: CANDIDATES }));
  }

  private draw(suggestions: NameSuggestion[]): void {
    // The same buttons stay, so that a keyboard finishing a word can't undo a tap on one.
    const shown = JSON.stringify(suggestions);
    if (shown === this.shown) return;
    this.shown = shown;
    const row = byId('names');
    row.hidden = !suggestions.length;
    row.replaceChildren();
    for (const suggestion of suggestions) {
      if (row.children.length === MOST) break;
      const chip = this.chip(suggestion);
      row.append(chip);
      // One that doesn't fit wraps to a next line. The first is shortened instead.
      if (chip.offsetTop > (row.firstElementChild as HTMLElement).offsetTop) chip.remove();
    }
  }

  private chip({ name, onList }: NameSuggestion): HTMLElement {
    const text = createElement('span', '', onList ? this.messages.text('onList', { name }) : name);
    if (onList) {
      const note = createElement('span', 'chip there');
      note.innerHTML = CHECK;
      note.append(text);
      return note;
    }
    const button = createElement('button', 'chip');
    button.type = 'button';
    button.append(text);
    // Keeps the keyboard open until the tap is done, so nothing moves under the finger.
    button.onpointerdown = (event) => event.preventDefault();
    button.onclick = () => this.onPick(name);
    return button;
  }
}
