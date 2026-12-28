/**
 * The iPhone keyboard covers the page instead of resizing it. This publishes
 * the height that is left, so a long sheet scrolls instead of running under it.
 */
export function trackKeyboard(): void {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const update = () => {
    document.documentElement.style.setProperty('--visible-height', `${viewport.height}px`);
  };
  viewport.addEventListener('resize', update);
  update();
}
