/** How long the effect of buying (or not buying) an item lasts. */
// Keep in step with the delays in list.css.
const EFFECT_MS = 1500;
const GLIDE_MS = 420;

interface Before {
  top: number;
  done: boolean;
  height: number;
  /** How far the card had been swiped when it was let go. */
  from: string;
}

/** When each row last changed, so a second render doesn't cut its effect short. */
const changed = new Map<string, number>();

/** Where the rows are now, and which of them are bought. Call before they are replaced. */
export function rememberRows(list: HTMLElement): Map<string, Before> {
  return new Map(
    [...list.querySelectorAll<HTMLElement>('li:not(.fold)')]
      .filter((li) => li.offsetHeight > 0)
      .map((li) => [
        li.dataset.key ?? '',
        {
          top: li.getBoundingClientRect().top,
          done: li.classList.contains('done'),
          // Measured once: halfway through folding away the row is already smaller.
          height: Number.parseFloat(li.style.getPropertyValue('--height')) || li.offsetHeight,
          from: li.dataset.from ?? li.style.getPropertyValue('--from'),
        },
      ]),
  );
}

/** Puts each row that was moved for its effect back where the list has it. */
const unsettled = new Set<() => void>();

export function settleRows(): void {
  for (const settle of unsettled) settle();
}

/**
 * What was just bought is sorted to the bottom, but says goodbye where it stood.
 * Not when bought items are on show: then it simply glides down to them.
 */
function holdInPlace(list: HTMLElement, rows: HTMLElement[], before: Map<string, Before>): void {
  unsettled.clear();
  if (list.classList.contains('show-bought')) return;
  const topOf = (li: HTMLElement) => before.get(li.dataset.key ?? '')?.top ?? Number.NaN;
  for (const li of rows.filter((row) => row.classList.contains('just-done'))) {
    const next = li.nextSibling;
    const after = [...list.querySelectorAll<HTMLElement>('li:not(.done), li.fold')].find(
      (other) => other.classList.contains('fold') || topOf(other) > topOf(li),
    );
    if (!after) continue;
    list.insertBefore(li, after);
    // Sorting looks past it: it is only here to be seen off.
    li.classList.add('leaving');
    const settle = () => {
      unsettled.delete(settle);
      li.classList.remove('just-done', 'leaving');
      if (li.isConnected) list.insertBefore(li, next?.isConnected ? next : null);
    };
    unsettled.add(settle);
    li.addEventListener('animationend', (event) => {
      if (event.animationName === 'stow') settle();
    });
  }
}

/** Lets the new rows glide to their places, and celebrates what was just bought. */
export function animateRows(
  list: HTMLElement,
  rows: HTMLElement[],
  before: Map<string, Before>,
): void {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const now = performance.now();
  for (const li of rows) {
    const key = li.dataset.key ?? '';
    const old = before.get(key);
    if (!old) continue;
    const done = li.classList.contains('done');
    if (old.done !== done) changed.set(key, now);
    const since = now - (changed.get(key) ?? -EFFECT_MS);
    if (since < EFFECT_MS) {
      li.classList.add(done ? 'just-done' : 'just-undone');
      // A row drawn again halfway goes on where it was.
      li.style.setProperty('--since', `${-since}ms`);
      li.style.setProperty('--height', `${old.height}px`);
      if (old.from) li.style.setProperty('--from', old.from);
    }
  }
  holdInPlace(list, rows, before);
  const bought = rows.find((row) => row.classList.contains('just-done'));
  const count = list.querySelector<HTMLElement>('.fold button');
  if (bought && count) {
    count.classList.add('took');
    count.style.setProperty('--since', bought.style.getPropertyValue('--since'));
  }
  for (const li of rows) {
    const old = before.get(li.dataset.key ?? '');
    if (!old) continue;
    const distance = old.top - li.getBoundingClientRect().top;
    if (still || Math.abs(distance) < 1) continue;
    li.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], {
      duration: GLIDE_MS,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
  }
}
