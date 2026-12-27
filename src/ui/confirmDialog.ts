import { byId } from './dom';

interface Choice {
  label: string;
  choose: () => void;
}

/** Asks before something is lost. `other` offers a milder way out next to Cancel. */
export function confirmDialog(
  question: string,
  label: string,
  onConfirm: () => void,
  other: Choice | null = null,
): void {
  const dialog = byId<HTMLDialogElement>('ask');
  byId('question').textContent = question;
  byId('yes').textContent = label;
  byId('other').hidden = !other;
  byId('other').textContent = other?.label ?? '';
  byId('askButtons').classList.toggle('stack', Boolean(other));
  dialog.returnValue = '';
  dialog.onclose = () => {
    if (dialog.returnValue === 'yes') onConfirm();
    if (dialog.returnValue === 'other') other?.choose();
  };
  dialog.showModal();
}
