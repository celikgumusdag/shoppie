const page = document.documentElement;

/** How far the indicator has to come down before letting go refreshes. */
const TRIGGER_PX = 70;
/** It never comes down further than this. */
const MOST_PX = 100;
/** The indicator follows the finger at half its speed, which feels like pulling. */
const RESISTANCE = 0.5;
/** Long enough to see that something happens. */
const SPIN_MS = 500;

/**
 * Pulling the page down from the top moves it down with the indicator, and reloads it. A home screen app on an iPhone has
 * no such thing of its own, and the browser's is turned off in the stylesheet.
 */
export function pullToRefresh(indicator: HTMLElement, refresh: () => void): void {
  let startX = 0;
  let startY = 0;
  let distance = 0;
  let tracking = false;
  let refreshing = false;

  const show = (px: number) => {
    distance = px;
    // Without a pull the header and the items aren't moved at all, not even by 0.
    if (px) page.style.setProperty('--pull', `0 ${px}px`);
    else page.style.removeProperty('--pull');
    indicator.style.setProperty('--turn', `${(px / TRIGGER_PX) * 300}deg`);
    indicator.classList.toggle('ready', px >= TRIGGER_PX);
  };

  const stop = () => {
    tracking = false;
    page.classList.remove('pulling');
    show(0);
  };

  document.addEventListener(
    'touchstart',
    (event) => {
      const touch = event.touches[0];
      if (refreshing) return;
      stop();
      if (!touch || event.touches.length > 1 || scrollY > 0) return;
      if (document.querySelector('dialog[open]')) return;
      tracking = true;
      startX = touch.clientX;
      startY = touch.clientY;
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    (event) => {
      const touch = event.touches[0];
      if (!tracking || !touch) return;
      const x = touch.clientX - startX;
      const y = touch.clientY - startY;
      // A row being moved or swiped, or a list that scrolls, is something else.
      const other = document.querySelector('.lift, .card.drag') || scrollY > 0;
      if (other || (!distance && Math.abs(x) > Math.abs(y))) return stop();
      if (y <= 0) return show(0);
      page.classList.add('pulling');
      show(Math.min(y * RESISTANCE, MOST_PX));
      if (event.cancelable) event.preventDefault();
    },
    { passive: false },
  );
  document.addEventListener('touchend', () => {
    if (!tracking || distance < TRIGGER_PX) return stop();
    tracking = false;
    refreshing = true;
    page.classList.remove('pulling');
    show(TRIGGER_PX);
    indicator.classList.add('spinning');
    setTimeout(refresh, SPIN_MS);
  });
  document.addEventListener('touchcancel', stop);
}
