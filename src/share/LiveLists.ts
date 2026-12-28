import { LANGUAGES } from '../i18n';
import { newId } from '../ids';
import { ListCipher } from './ListCipher';
import { isPicture } from './SharedListLink';
import { supabaseRpc } from './supabaseRpc';

const PARAMETER = 'l';
const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
/** The list's ID in the database, a dot, and the key that opens it. */
const REMOTE_ID = `(${UUID})\\.([\\w-]{22})`;
const MAX_NAME = 80;

/** One item on its way to or from the others. Absent fields haven't changed. */
export interface ItemChange {
  id: string;
  name?: string;
  picture?: string | null;
  done?: boolean;
  /** When it was added, or where it was moved to since; decides the order. */
  created?: number;
  /** The new `created` of an item that was moved. Only sent, never received. */
  position?: number;
  deleted?: boolean;
}

export interface ListUpdate {
  name: string;
  version: number;
  items: ItemChange[];
}

export function isRemoteId(text: string): boolean {
  return new RegExp(`^${REMOTE_ID}$`, 'i').test(text);
}

/** An ID for a list that doesn't exist yet; `restore` creates it. */
export function newRemoteId(): string {
  return `${newId()}.${ListCipher.newKey()}`;
}

/** The address in a language is what gives the link a preview in that language. */
export function liveListUrl(remoteId: string, lang: string): string {
  const url = new URL(location.href);
  const root = url.pathname.replace(new RegExp(`/(?:${LANGUAGES.join('|')})/$`), '/');
  url.pathname = `${root}${lang}/`;
  url.search = '';
  url.hash = `${PARAMETER}=${remoteId}`;
  return url.href;
}

/** Finds the list in a link, also with a message around it; null if there is none. */
export function readLiveListId(text: string): string | null {
  const match = text.match(new RegExp(`#${PARAMETER}=${REMOTE_ID}(?![\\w-])`, 'i'));
  return match ? `${match[1]?.toLowerCase()}.${match[2]}` : null;
}

/** The lists several people edit together. The database only gets to see sealed texts. */
export class LiveLists {
  private readonly ciphers = new Map<string, ListCipher>();

  /** Returns the ID to share, which includes the key. */
  async create(name: string): Promise<string> {
    const key = ListCipher.newKey();
    // The name can't be tied to an ID that doesn't exist yet, so only to its role.
    const id = await supabaseRpc('create_live_list', {
      p_name: await new ListCipher(key).encrypt(name, 'list'),
    });
    if (typeof id !== 'string') throw new TypeError('No list was created.');
    return `${id}.${key}`;
  }

  /** Brings back a list that was erased because nobody opened it, under the same link. */
  async restore(remoteId: string, name: string): Promise<void> {
    const { id, cipher } = this.open(remoteId);
    await supabaseRpc('create_live_list', {
      p_id: id,
      p_name: await cipher.encrypt(name, 'list'),
    });
  }

  /** Erases the list with all pictures, for everyone. */
  async delete(remoteId: string): Promise<void> {
    await supabaseRpc('delete_live_list', { p_id: this.open(remoteId).id });
  }

  /**
   * Sends changes and returns what is new since `version`: 'deleted' if somebody
   * deleted the list, null if the database doesn't know it (anymore).
   */
  async sync(
    remoteId: string,
    version: number,
    newName: string | null = null,
    changes: ItemChange[] = [],
  ): Promise<ListUpdate | 'deleted' | null> {
    const { id, cipher } = this.open(remoteId);
    const answer = (await supabaseRpc('sync_live_list', {
      p_id: id,
      p_since: version,
      p_name: newName === null ? null : await cipher.encrypt(newName, 'list'),
      p_changes: await Promise.all(changes.map((change) => seal(change, cipher))),
    })) as (ListUpdate & { deleted?: boolean }) | null;
    if (answer === null) return null;
    if (answer.deleted) return 'deleted';
    if (typeof answer.version !== 'number' || !Array.isArray(answer.items)) {
      throw new TypeError('The shared list has an unknown form.');
    }
    return {
      name: await cipher.decrypt(answer.name, 'list'),
      version: answer.version,
      items: await Promise.all(answer.items.map((item) => unseal(item, cipher))),
    };
  }

  private open(remoteId: string): { id: string; cipher: ListCipher } {
    const [, id, key] = remoteId.match(new RegExp(`^${REMOTE_ID}$`, 'i')) ?? [];
    if (!id || !key) throw new TypeError('Not a shared list.');
    const cipher = this.ciphers.get(remoteId) ?? new ListCipher(key);
    this.ciphers.set(remoteId, cipher);
    return { id, cipher };
  }
}

async function seal(change: ItemChange, cipher: ListCipher): Promise<ItemChange> {
  const sealed = { ...change };
  if (change.name !== undefined)
    sealed.name = await cipher.encrypt(change.name, `${change.id}/name`);
  if (change.picture) sealed.picture = await cipher.encrypt(change.picture, `${change.id}/picture`);
  return sealed;
}

/** Opens an item. Anyone with the link can write, so the content is checked as well. */
async function unseal(item: ItemChange, cipher: ListCipher): Promise<ItemChange> {
  const { id, done, created } = item;
  if (item.deleted) return { id, deleted: true };
  const name = await cipher.decrypt(item.name ?? '', `${id}/name`);
  const picture = item.picture && (await cipher.decrypt(item.picture, `${id}/picture`));
  if (
    !name ||
    name.length > MAX_NAME ||
    typeof done !== 'boolean' ||
    typeof created !== 'number' ||
    (picture && !isPicture(picture))
  ) {
    throw new TypeError('The shared list contains an invalid item.');
  }
  return { id, name, done, created, ...(picture === undefined ? {} : { picture }) };
}
