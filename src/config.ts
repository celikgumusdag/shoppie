/**
 * Supabase project for short share links. Use the publishable (anon) key only,
 * never the secret key. Leave both empty to share with long links instead.
 */
export const SUPABASE = {
  url: 'https://jmmuoqcxbxwhqjzepnzm.supabase.co',
  key: 'sb_publishable_xuj-8BFUxj3Ep_o75YzNNQ_XKwtYVvZ',
} as const;

export const LANGUAGE_STORAGE_KEY = 'shoppie-lang';

export const GESTURE = {
  holdMs: 550,
  moveThresholdPx: 10,
  swipeThresholdPx: 110,
  swipeThresholdRatio: 0.3,
} as const;

export const TOAST_MS = 5000;
