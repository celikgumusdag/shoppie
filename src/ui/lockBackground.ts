/**
 * Keeps the page still while a dialog is open. The stylesheet does so too, but an
 * iPhone still drags the page along, most of all when the keyboard is open. So a
 * finger only moves something when the dialog itself has more to show that way.
 */
export function lockBackground(): void {
  let last = 0;
  document.addEventListener(
    'touchstart',
    (event) => {
      last = event.touches[0]?.clientY ?? 0;
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    (event) => {
      const dialog = document.querySelector('dialog[open]');
      const touch = event.touches[0];
      if (!dialog || !touch) return;
      const down = last - touch.clientY;
      last = touch.clientY;
      if (event.cancelable && !(isOn(dialog, touch) && canScroll(dialog, down))) {
        event.preventDefault();
      }
    },
    { passive: false },
  );
}

/** The dimmed part counts as the dialog too, so look at where the finger is. */
function isOn(dialog: Element, touch: Touch): boolean {
  const box = dialog.getBoundingClientRect();
  return touch.clientY >= box.top && touch.clientY <= box.bottom;
}

function canScroll(dialog: Element, down: number): boolean {
  const rest = dialog.scrollHeight - dialog.clientHeight - dialog.scrollTop;
  return down > 0 ? rest > 1 : dialog.scrollTop > 0;
}
