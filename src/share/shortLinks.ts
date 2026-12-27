import type { SharedItem } from '../domain/ShoppingItem';
import { SharedListLink } from './SharedListLink';
import { supabaseRpc } from './supabaseRpc';

const MAX_PLAIN_LINK = 4000;

/** A read-only copy inside the link itself, without pictures if they don't fit. */
export function createCopyLink(items: SharedItem[], links: SharedListLink): string {
  try {
    const url = links.create(items);
    if (url.length <= MAX_PLAIN_LINK) return url;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  return links.create(items.map(({ name }) => ({ name, picture: null })));
}

/** Opens a short link from before lists were live. Null if the address isn't one. */
export async function readShortLink(): Promise<SharedItem[] | null> {
  const id = new URLSearchParams(location.hash.slice(1)).get('s');
  if (id === null) return null;
  try {
    // The same checks as for long links, with room for more pictures
    const checker = new SharedListLink(location.href, 2_000_000);
    const items = (await supabaseRpc('get_shared_list', { p_id: id })) as unknown[];
    return checker.read(checker.create(items)) ?? [];
  } catch (error) {
    console.warn(error);
    throw new TypeError('The shared list could not be loaded.');
  }
}
