import { byId } from './dom';

export function confirmDialog(question: string, label: string, onConfirm: () => void): void {
  const dialog = byId<HTMLDialogElement>('ask');
  byId('question').textContent = question;
  byId('yes').textContent = label;
  dialog.returnValue = '';
  dialog.onclose = () => {
    if (dialog.returnValue === 'yes') onConfirm();
  };
  dialog.showModal();
}
