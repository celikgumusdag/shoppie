import { MAX_LIST_NAME } from '../config';
import { byId } from './dom';
import { askToFill, clearHint } from './requiredField';

/** Asks for the name of a list. A new list can also be a link somebody sent. */
export function listDialog(options: {
  title: string;
  name: string;
  /** What to say when the name is empty. */
  missing: string;
  isNew: boolean;
  submit: (text: string) => void;
}): void {
  const dialog = byId<HTMLDialogElement>('listDialog');
  const input = byId<HTMLInputElement>('listName');
  byId('listTitle').textContent = options.title;
  input.maxLength = options.isNew ? 2000 : MAX_LIST_NAME;
  input.oninput = (event) => {
    if (!(event as InputEvent).isComposing) shorten();
  };
  // Japanese is typed as sounds first; cutting those off would spoil the word.
  input.addEventListener('compositionend', shorten);
  input.value = options.name.slice(0, MAX_LIST_NAME);
  clearHint(input);
  byId('listForm').onsubmit = (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return askToFill(input, options.missing);
    dialog.close();
    options.submit(text);
  };
  byId('listCancel').onclick = () => dialog.close();
  dialog.showModal();
  input.select();
}

/** A link has to fit as well, so only a name is kept short. */
function shorten(): void {
  const input = byId<HTMLInputElement>('listName');
  if (input.value.includes('://')) return;
  if (input.value.length > MAX_LIST_NAME) input.value = input.value.slice(0, MAX_LIST_NAME);
}
