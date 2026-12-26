import { GESTURE } from '../config';
import type { ListItem } from '../domain/ShoppingItem';
import { t } from '../i18n';
import { byId } from './dom';

export interface CardActions {
  toggle: () => void;
  /** Without these, the card can't be edited or deleted. */
  edit?: () => void;
  remove?: () => void;
}

/** Swipe, hold and keyboard handling for one card. */
export function attachGestures(
  li: HTMLLIElement,
  card: HTMLElement,
  item: ListItem,
  { toggle, edit, remove }: CardActions,
): void {
  let startX = 0;
  let startY = 0;
  let dx = 0;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let active = false;
  let swiping = false;

  const reset = () => {
    clearTimeout(holdTimer);
    active = false;
    swiping = false;
    dx = 0;
    card.classList.remove('drag', 'held');
    card.style.transform = '';
  };

  card.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    reset();
    active = true;
    startX = event.clientX;
    startY = event.clientY;

    if (edit) {
      holdTimer = setTimeout(() => {
        reset();
        navigator.vibrate?.(30);
        ignoreTouchUntilRelease(byId('editor'));
        edit();
      }, GESTURE.holdMs);
    }

    card.classList.add('held');
  };

  card.onpointermove = (event) => {
    if (!active) return;
    const mx = event.clientX - startX;
    const my = event.clientY - startY;

    if (!swiping) {
      if (Math.hypot(mx, my) < GESTURE.moveThresholdPx) return;
      clearTimeout(holdTimer);
      card.classList.remove('held');
      if (Math.abs(mx) <= Math.abs(my)) return reset();
      if (mx < 0 && !remove) return reset();
      swiping = true;
      card.classList.add('drag');
      card.setPointerCapture(event.pointerId);
    }

    dx = !remove && mx < 0 ? 0 : mx;
    if (dx === 0) {
      card.style.transform = '';
      li.classList.remove('undo', 'right', 'left');
      return;
    }
    card.style.transform = `translateX(${dx}px)`;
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
    const threshold = Math.min(
      GESTURE.swipeThresholdPx,
      card.offsetWidth * GESTURE.swipeThresholdRatio,
    );
    reset();
    if (moved > threshold) toggle();
    else if (moved < -threshold) remove?.();
  };

  card.onpointercancel = reset;
  card.oncontextmenu = (event) => event.preventDefault();

  card.onkeydown = (event) => {
    const action = { Enter: edit, ' ': toggle, Delete: remove }[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };
}

/** Stops the finger that opened the editor from also tapping something inside it. */
function ignoreTouchUntilRelease(element: HTMLElement): void {
  element.style.pointerEvents = 'none';
  const release = () => {
    removeEventListener('pointerup', release);
    removeEventListener('pointercancel', release);
    setTimeout(() => {
      element.style.pointerEvents = '';
    }, 350);
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
}
