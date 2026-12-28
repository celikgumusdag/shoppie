/**
 * Keeps the page still while a dialog is open. The stylesheet does so too, but an
 * iPhone still drags the page along when a finger moves over the dimmed part, or over
 * a dialog that has nothing to scroll itself.
 */
export function lockBackground(): void {
  document.addEventListener(
    'touchmove',
    (event) => {
      const dialog = document.querySelector('dialog[open]');
      if (!dialog || !event.cancelable) return;
      const inside = dialog.contains(event.target as Node) && isTouched(dialog, event);
      if (inside && dialog.scrollHeight > dialog.clientHeight) return;
      event.preventDefault();
    },
    { passive: false },
  );
}

/** The dimmed part counts as the dialog itself, so look at where the finger is. */
function isTouched(dialog: Element, event: TouchEvent): boolean {
  if (event.target !== dialog) return true;
  const touch = event.touches[0];
  const box = dialog.getBoundingClientRect();
  return Boolean(touch && touch.clientY >= box.top && touch.clientY <= box.bottom);
}
