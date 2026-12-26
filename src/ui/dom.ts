/** The element with this id. index.html is fixed, so a missing one is a bug. */
export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: #${id}`);
  return element as T;
}

/** SVG elements have no `hidden` property, so the attribute is set directly. */
export function toggleHidden(id: string, hidden: boolean): void {
  document.getElementById(id)?.toggleAttribute('hidden', hidden);
}
