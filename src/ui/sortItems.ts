import { GESTURE } from '../config';

/** How close to the edge of the screen a dragged row makes the page scroll along. */
const EDGE_TOP_PX = 80;
/** More, because of the button at the bottom. */
const EDGE_BOTTOM_PX = 130;
const SCROLL_STEP_PX = 8;
const SLIDE_MS = 160;

/** The item that was moved, and the ones that are now right above and below it. */
export type Moved = (id: number, above: number | null, below: number | null) => Promise<void>;

/**
 * Lets the rows of the list be dragged into another order. A finger has to rest on a row
 * first, because a plain move scrolls the page; a mouse can drag up or down right away.
 * With the keyboard, Alt and an arrow key move the focused row. What is bought stays
 * below what isn't.
 */
export function makeItemsSortable(list: HTMLElement, moved: Moved): void {
  let row: HTMLElement | null = null;
  let dragging = false;
  /** The release after dragging also counts as a click, which shouldn't open the item. */
  let dropped = false;
  let startX = 0;
  let startY = 0;
  let pointerY = 0;
  /** Where on the row it was picked up. */
  let grip = 0;
  let from: Element | null = null;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;

  /** Where the row belongs on the screen, without the shift of being dragged. */
  const topOf = (each: HTMLElement) =>
    list.getBoundingClientRect().top +
    each.offsetTop -
    (list.firstElementChild as HTMLElement).offsetTop;

  const place = () => {
    if (!row) return;
    const middle = pointerY - grip + row.offsetHeight / 2;
    // The neighbours move instead of the row itself, so the browser keeps following the finger.
    for (;;) {
      const before = neighbour(row, 'previousElementSibling');
      const after = neighbour(row, 'nextElementSibling');
      const passed =
        before && middle < topOf(before) + before.offsetHeight / 2
          ? before
          : after && middle > topOf(after) + after.offsetHeight / 2
            ? after
            : null;
      if (!passed) break;
      const old = topOf(passed);
      if (passed === before) row.after(passed);
      else row.before(passed);
      slide(passed, old - topOf(passed));
    }
    // Not outside the list: below it, the page would keep growing while it scrolls along.
    const { top, bottom } = list.getBoundingClientRect();
    const y = Math.min(Math.max(pointerY - grip, top), bottom - row.offsetHeight);
    row.style.transform = `translateY(${y - topOf(row)}px) scale(1.03)`;
  };

  const follow = () => {
    // Only towards an edge: a row that was already close to one can be held there.
    const y = pointerY - startY;
    if (pointerY < EDGE_TOP_PX && y < -GESTURE.moveThresholdPx) scrollBy(0, -SCROLL_STEP_PX);
    else if (pointerY > innerHeight - EDGE_BOTTOM_PX && y > GESTURE.moveThresholdPx) {
      scrollBy(0, SCROLL_STEP_PX);
    }
    place();
    frame = requestAnimationFrame(follow);
  };

  const pickUp = () => {
    if (!row) return;
    dragging = true;
    grip = pointerY - topOf(row);
    from = row.previousElementSibling;
    row.classList.add('lift');
    navigator.vibrate?.(20);
    follow();
  };

  const letGo = () => {
    clearTimeout(holdTimer);
    cancelAnimationFrame(frame);
    if (row && dragging) {
      place();
      row.classList.remove('lift');
      row.style.transform = '';
      dropped = true;
      if (row.previousElementSibling !== from) void report(row, moved);
    }
    row = null;
    dragging = false;
  };

  list.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    letGo();
    dropped = false;
    row = (event.target as Element).closest<HTMLElement>('li:not(.fold, .leaving)');
    startX = event.clientX;
    startY = pointerY = event.clientY;
    if (row) holdTimer = setTimeout(pickUp, GESTURE.holdMs);
  });
  addEventListener('pointermove', (event) => {
    if (!row || !event.isPrimary) return;
    pointerY = event.clientY;
    if (dragging) return;
    const x = Math.abs(event.clientX - startX);
    const y = Math.abs(event.clientY - startY);
    if (Math.hypot(x, y) < GESTURE.moveThresholdPx) return;
    clearTimeout(holdTimer);
    if (event.pointerType === 'mouse' && y > x) pickUp();
    else letGo();
  });
  addEventListener('pointerup', letGo);
  addEventListener('pointercancel', letGo);
  // Once a row is picked up, the page must stay put.
  list.addEventListener(
    'touchmove',
    (event) => {
      if (dragging && event.cancelable) event.preventDefault();
    },
    { passive: false },
  );
  list.addEventListener(
    'click',
    (event) => {
      // A click without a pointer (detail 0) comes from the keyboard.
      if (dropped && event.detail) event.stopPropagation();
      dropped = false;
    },
    { capture: true },
  );

  list.addEventListener('keydown', async (event) => {
    const side = {
      ArrowUp: 'previousElementSibling' as const,
      ArrowDown: 'nextElementSibling' as const,
    }[event.key];
    const focused = (event.target as Element).closest<HTMLElement>('li');
    if (!side || !event.altKey || !focused) return;
    event.preventDefault();
    const passed = neighbour(focused, side);
    if (!passed) return;
    if (side === 'previousElementSibling') passed.before(focused);
    else passed.after(focused);
    await report(focused, moved);
    list.querySelector<HTMLElement>(`[data-id="${focused.dataset.id}"] .card`)?.focus();
  });
}

/** The row next to this one, unless only one of the two is bought. */
function neighbour(
  row: HTMLElement,
  side: 'previousElementSibling' | 'nextElementSibling',
): HTMLElement | null {
  let next = row[side] as HTMLElement | null;
  // What was just bought is on its way out.
  while (next?.classList.contains('leaving')) next = next[side] as HTMLElement | null;
  if (!next || next.classList.contains('fold')) return null;
  return next.classList.contains('done') === row.classList.contains('done') ? next : null;
}

function report(row: HTMLElement, moved: Moved): Promise<void> {
  const id = (each: HTMLElement | null) => (each ? Number(each.dataset.id) : null);
  return moved(
    Number(row.dataset.id),
    id(neighbour(row, 'previousElementSibling')),
    id(neighbour(row, 'nextElementSibling')),
  );
}

/** Shows a row gliding to its new place, `distance` from where it was. */
function slide(row: HTMLElement, distance: number): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  row.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], {
    duration: SLIDE_MS,
    easing: 'ease-out',
  });
}
