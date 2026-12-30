import { GESTURE } from '../config';
import type { ListItem } from '../domain/ShoppingItem';
import { t } from '../i18n';

export interface CardActions {
  toggle: () => void;
  /** Without these, the card can't be edited or deleted. */
  edit?: () => void;
  remove?: () => void;
}

/** Tap, swipe and keyboard handling for one card. Holding it is for sortItems.ts. */
export function attachGestures(
  li: HTMLLIElement,
  card: HTMLElement,
  item: ListItem,
  { toggle, edit, remove }: CardActions,
): void {
  let startX = 0;
  let startY = 0;
  let dx = 0;
  let active = false;
  let swiping = false;
  /** The release after a swipe also counts as a click, which shouldn't open the item. */
  let swiped = false;

  /** How far a swipe has to go to count. */
  const threshold = () =>
    Math.min(GESTURE.swipeThresholdPx, card.offsetWidth * GESTURE.swipeThresholdRatio);

  const reset = () => {
    active = false;
    swiping = false;
    dx = 0;
    card.classList.remove('drag', 'held');
    card.style.transform = '';
    li.classList.remove('armed');
  };

  card.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    reset();
    swiped = false;
    active = true;
    startX = event.clientX;
    startY = event.clientY;
    card.classList.add('held');
  };

  card.onpointermove = (event) => {
    if (!active) return;
    if (li.classList.contains('lift')) return reset();
    const mx = event.clientX - startX;
    const my = event.clientY - startY;

    if (!swiping) {
      if (Math.hypot(mx, my) < GESTURE.moveThresholdPx) return;
      card.classList.remove('held');
      if (Math.abs(mx) <= Math.abs(my)) return reset();
      if (mx < 0 && !remove) return reset();
      swiping = swiped = true;
      card.classList.add('drag');
      card.setPointerCapture(event.pointerId);
    }

    dx = !remove && mx < 0 ? 0 : mx;
    if (dx === 0) {
      card.style.transform = '';
      li.classList.remove('undo', 'right', 'left', 'armed');
      return;
    }
    card.style.transform = `translateX(${dx}px)`;
    // Shows, and on phones that can, lets you feel, that letting go now counts.
    const armed = Math.abs(dx) > threshold();
    if (armed && !li.classList.contains('armed')) navigator.vibrate?.(12);
    li.classList.toggle('armed', armed);
    li.classList.toggle('undo', Boolean(item.done));
    li.classList.toggle('right', dx > 0);
    li.classList.toggle('left', dx < 0);
    const lang = document.documentElement.lang || 'en';
    li.dataset.label = t(
      lang,
      dx < 0 ? 'deleteLabel' : item.done ? 'notBoughtLabel' : 'boughtLabel',
    );
  };

  card.onpointerup = () => {
    const moved = swiping ? dx : 0;
    const enough = threshold();
    reset();
    if (moved > enough) {
      // The effect goes on from where the finger let go, not from where the card started.
      li.dataset.from = `${moved}px`;
      toggle();
    } else if (moved < -enough) remove?.();
  };

  card.onpointercancel = reset;
  card.onclick = (event) => {
    // Tapping the picture shows it larger.
    if (!swiped && !(event.target as Element).closest('.zoom')) edit?.();
  };
  card.oncontextmenu = (event) => event.preventDefault();

  card.onkeydown = (event) => {
    const action = { Enter: edit, ' ': toggle, Delete: remove }[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };
}
