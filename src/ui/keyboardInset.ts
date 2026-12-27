/**
 * The iPhone keyboard covers the page instead of resizing it, which hides a
 * bottom sheet. This publishes the covered height so the sheet can sit above it.
 */
export function trackKeyboard(): void {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const update = () => {
    const covered = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
    const style = document.documentElement.style;
    style.setProperty('--keyboard', `${covered}px`);
    style.setProperty('--visible-height', `${viewport.height}px`);
  };
  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
  update();
}
