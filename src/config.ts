/**
 * Supabase project for shared lists. Use the publishable (anon) key only,
 * never the secret key. Without it, sharing makes a read-only copy inside the link.
 */
export const SUPABASE = {
  url: 'https://jmmuoqcxbxwhqjzepnzm.supabase.co',
  key: 'sb_publishable_xuj-8BFUxj3Ep_o75YzNNQ_XKwtYVvZ',
} as const;

export const LANGUAGE_STORAGE_KEY = 'shoppie-lang';

export const INSTALL_STORAGE_KEY = 'shoppie-install';

export const HINT_STORAGE_KEY = 'shoppie-opens';
export const HINT_OPENS = 5;
export const SELECTED_LIST_STORAGE_KEY = 'shoppie-list';

/** How often the open list looks for changes by others. */
export const SYNC_INTERVAL_MS = 10_000;

export const GESTURE = {
  holdMs: 400,
  tabHoldMs: 300,
  moveThresholdPx: 10,
  swipeThresholdPx: 110,
  swipeThresholdRatio: 0.3,
} as const;

/** Short enough to read in the row of lists. */
export const MAX_LIST_NAME = 25;

export const TOAST_MS = 5000;
