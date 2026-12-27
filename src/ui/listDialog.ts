import { byId } from './dom';

/** Asks for the name of a list. A new list can also be a link somebody sent. */
export function listDialog(options: {
  title: string;
  name: string;
  isNew: boolean;
  submit: (text: string) => void;
}): void {
  const dialog = byId<HTMLDialogElement>('listDialog');
  const input = byId<HTMLInputElement>('listName');
  byId('listTitle').textContent = options.title;
  byId('listLinkHint').hidden = !options.isNew;
  // A link has to fit as well; a name is cut to size when it is saved.
  input.maxLength = options.isNew ? 2000 : 40;
  input.value = options.name;
  byId('listForm').onsubmit = (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return input.focus();
    dialog.close();
    options.submit(text);
  };
  byId('listCancel').onclick = () => dialog.close();
  dialog.showModal();
  input.select();
}
