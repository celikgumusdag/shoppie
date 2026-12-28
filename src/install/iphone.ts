/** The buttons sit elsewhere in every Safari, and the menu has another icon. */
export interface SafariLayout {
  /** The button that leads to sharing; null where the share button itself is in view. */
  menu: 'lines' | 'dots' | null;
  /** Where that first button is at the bottom of the screen; null on an iPad. */
  corner: 'left' | 'middle' | 'right' | null;
}

/**
 * How to add a site in this Safari, or null where the lists wouldn't come along: that
 * takes iOS 17.2, and Safari itself rather than another browser.
 */
export function safariLayout(agent: string, touchPoints: number): SafariLayout | null {
  // Other browsers with a similar name don't hand their cookies to the app.
  if (/EdgiOS|OPT\/|OPiOS|DuckDuckGo|Ddg\//.test(agent)) return null;
  // An iPad introduces itself as a Mac, but a Mac has no touch screen.
  const tablet = /iPad/.test(agent) || (/Macintosh/.test(agent) && touchPoints > 1);
  const version = agent.match(/Version\/(\d+)\.(\d+).* Safari\//);
  if (!version || !(tablet || /iPhone/.test(agent))) return null;
  const [major, minor] = [Number(version[1]), Number(version[2])];
  if (major < 17 || (major === 17 && minor < 2)) return null;
  if (tablet) return { menu: null, corner: null };
  if (major >= 27) return { menu: 'lines', corner: 'left' };
  if (major === 26) return { menu: 'dots', corner: 'right' };
  return { menu: null, corner: 'middle' };
}
