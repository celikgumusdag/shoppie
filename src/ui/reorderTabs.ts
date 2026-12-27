import { GESTURE } from '../config';

/** How close to the edge a dragged tab makes the row scroll along. */
const EDGE_PX = 36;
const SCROLL_STEP_PX = 7;

/**
 * Lets the tabs in a row be dragged into another order. A finger has to rest on a tab
 * first, because a plain swipe scrolls the row; a mouse can drag right away. With the
 * keyboard, Alt and an arrow key move the focused tab.
 */
export function makeTabsSortable(row: HTMLElement, reordered: (ids: number[]) => void): void {
  let tab: HTMLElement | null = null;
  let dragging = false;
  /** The release after dragging also counts as a click, which shouldn't open the list. */
  let dropped = false;
  let startX = 0;
  let startY = 0;
  let pointerX = 0;
  /** Where on the tab it was picked up. */
  let grip = 0;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;

  const order = () =>
    Array.from(row.querySelectorAll<HTMLElement>('.tab'), (each) => Number(each.dataset.id));

  const place = () => {
    if (!tab) return;
    const box = row.getBoundingClientRect();
    const middle = pointerX - box.left - grip + row.scrollLeft + tab.offsetWidth / 2;
    // The neighbours move instead of the tab itself, so the browser keeps following the finger.
    const before = tab.previousElementSibling as HTMLElement | null;
    const after = tab.nextElementSibling as HTMLElement | null;
    if (before && middle < before.offsetLeft + before.offsetWidth / 2) tab.after(before);
    else if (after && middle > after.offsetLeft + after.offsetWidth / 2) tab.before(after);
    const left = pointerX - box.left - grip + row.scrollLeft;
    tab.style.transform = `translateX(${left - tab.offsetLeft}px) scale(1.05)`;
  };

  const follow = () => {
    const box = row.getBoundingClientRect();
    if (pointerX < box.left + EDGE_PX) row.scrollLeft -= SCROLL_STEP_PX;
    else if (pointerX > box.right - EDGE_PX) row.scrollLeft += SCROLL_STEP_PX;
    place();
    frame = requestAnimationFrame(follow);
  };

  const pickUp = () => {
    if (!tab) return;
    dragging = true;
    grip = pointerX - tab.getBoundingClientRect().left;
    tab.classList.add('drag');
    navigator.vibrate?.(20);
    follow();
  };

  const letGo = () => {
    clearTimeout(holdTimer);
    cancelAnimationFrame(frame);
    if (tab && dragging) {
      tab.classList.remove('drag');
      tab.style.transform = '';
      dropped = true;
      reordered(order());
    }
    tab = null;
    dragging = false;
  };

  row.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    letGo();
    dropped = false;
    tab = (event.target as Element).closest<HTMLElement>('.tab');
    startX = pointerX = event.clientX;
    startY = event.clientY;
    if (tab && event.pointerType !== 'mouse') holdTimer = setTimeout(pickUp, GESTURE.tabHoldMs);
  });
  addEventListener('pointermove', (event) => {
    if (!tab || !event.isPrimary) return;
    pointerX = event.clientX;
    if (dragging) return;
    const moved = Math.hypot(event.clientX - startX, event.clientY - startY);
    if (moved < GESTURE.moveThresholdPx) return;
    if (event.pointerType === 'mouse') pickUp();
    else letGo();
  });
  addEventListener('pointerup', letGo);
  addEventListener('pointercancel', letGo);
  // Once a tab is picked up, the row must stay put.
  row.addEventListener(
    'touchmove',
    (event) => {
      if (dragging) event.preventDefault();
    },
    { passive: false },
  );
  row.addEventListener(
    'click',
    (event) => {
      // A click without a pointer (detail 0) comes from the keyboard.
      if (dropped && event.detail) event.stopPropagation();
      dropped = false;
    },
    { capture: true },
  );
  row.addEventListener('contextmenu', (event) => event.preventDefault());

  row.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const focused = (event.target as Element).closest<HTMLElement>('.tab');
    if (!step || !event.altKey || !focused) return;
    event.preventDefault();
    if (step < 0) focused.previousElementSibling?.before(focused);
    else focused.nextElementSibling?.after(focused);
    const id = focused.dataset.id;
    reordered(order());
    row.querySelector<HTMLElement>(`[data-id="${id}"]`)?.focus();
  });
}
