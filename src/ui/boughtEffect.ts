/** How long the effect of buying (or not buying) an item lasts. */
const EFFECT_MS = 900;
const GLIDE_MS = 420;

interface Before {
  top: number;
  done: boolean;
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
        { top: li.getBoundingClientRect().top, done: li.classList.contains('done') },
      ]),
  );
}

/** Lets the new rows glide to their places, and celebrates what was just bought. */
export function animateRows(rows: HTMLElement[], before: Map<string, Before>): void {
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
    }
    const distance = old.top - li.getBoundingClientRect().top;
    if (still || Math.abs(distance) < 1) continue;
    li.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], {
      duration: GLIDE_MS,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
  }
}
