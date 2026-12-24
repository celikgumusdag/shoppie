import { SharedListLink } from './SharedListLink.js';

// Paste your Supabase project URL and publishable (anon) key. Never use the secret key here.
const SUPABASE_URL = 'https://jmmuoqcxbxwhqjzepnzm.supabase.co';
const SUPABASE_KEY = 'sb_publishable_xuj-8BFUxj3Ep_o75YzNNQ_XKwtYVvZ';
const MAX_PLAIN_LINK = 4000;

async function rpc(name, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`Supabase ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// Same item checks as long links, with room for more pictures
function validate(items) {
  const checker = new SharedListLink();
  checker.maxUrlLength = 2000000;
  return checker.read(checker.create(items));
}

export async function createShareUrl(items, links) {
  if (SUPABASE_URL && SUPABASE_KEY) {
    try {
      const id = await rpc('create_shared_list', { p_items: validate(items).map(({ name, picture }) => ({ name, picture })) });
      const url = new URL(location.href);
      url.search = '';
      url.hash = `s=${id}`;
      return { url: url.href, withoutPictures: false };
    } catch (err) {
      console.warn(err);
    }
  }
  try {
    const url = links.create(items);
    if (url.length <= MAX_PLAIN_LINK) return { url, withoutPictures: false };
  } catch (err) {
    if (!(err instanceof RangeError)) throw err;
  }
  const url = links.create(items.map(({ name }) => ({ name, picture: null })));
  return { url, withoutPictures: items.some(item => item.picture) };
}

// Returns null when the address is not a short link
export async function readShortLink() {
  const id = new URLSearchParams(location.hash.slice(1)).get('s');
  if (id === null) return null;
  try {
    return validate(await rpc('get_shared_list', { p_id: id }));
  } catch (err) {
    console.warn(err);
    throw new TypeError('The shared list could not be loaded.');
  }
}
