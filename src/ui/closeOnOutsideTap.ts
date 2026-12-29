/** A tap on the dimmed page next to a dialog does what its Cancel button does. */
export function closeOnOutsideTap(dialog: HTMLDialogElement): void {
  /** A drag that starts on the card, such as selecting text, must not close it. */
  let startedOutside = false;

  // The dimmed part belongs to the dialog element, so look at where the finger is.
  const outside = (event: MouseEvent) => {
    const box = dialog.getBoundingClientRect();
    return (
      event.target === dialog &&
      (event.clientX < box.left ||
        event.clientX > box.right ||
        event.clientY < box.top ||
        event.clientY > box.bottom)
    );
  };

  dialog.addEventListener('pointerdown', (event) => {
    startedOutside = outside(event);
  });
  dialog.addEventListener('click', (event) => {
    if (startedOutside && outside(event)) dialog.close();
    startedOutside = false;
  });
}
