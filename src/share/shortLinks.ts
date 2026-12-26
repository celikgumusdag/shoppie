import { SUPABASE } from '../config';
import type { SharedItem } from '../domain/ShoppingItem';
import { SharedListLink } from './SharedListLink';
import { supabaseRpc } from './supabaseRpc';

const MAX_PLAIN_LINK = 4000;

export interface ShareLink {
  url: string;
  withoutPictures: boolean;
}

// Same item checks as long links, with room for more pictures
function validate(items: unknown): SharedItem[] {
  const checker = new SharedListLink(location.href, 2_000_000);
  return checker.read(checker.create(items as unknown[])) ?? [];
}

/** A short link if the database is reachable, otherwise the list inside the link. */
export async function createShareUrl(
  items: SharedItem[],
  links: SharedListLink,
): Promise<ShareLink> {
  if (SUPABASE.url && SUPABASE.key) {
    try {
      const id = await supabaseRpc('create_shared_list', { p_items: validate(items) });
      const url = new URL(location.href);
      url.search = '';
      url.hash = `s=${id}`;
      return { url: url.href, withoutPictures: false };
    } catch (error) {
      console.warn(error);
    }
  }
  try {
    const url = links.create(items);
    if (url.length <= MAX_PLAIN_LINK) return { url, withoutPictures: false };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  const url = links.create(items.map(({ name }) => ({ name, picture: null })));
  return { url, withoutPictures: items.some((item) => item.picture) };
}

/** Returns null when the address is not a short link. */
export async function readShortLink(): Promise<SharedItem[] | null> {
  const id = new URLSearchParams(location.hash.slice(1)).get('s');
  if (id === null) return null;
  try {
    return validate(await supabaseRpc('get_shared_list', { p_id: id }));
  } catch (error) {
    console.warn(error);
    throw new TypeError('The shared list could not be loaded.');
  }
}
