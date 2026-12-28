import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ListSync } from '../../src/share/ListSync';
import { LiveLists, liveListUrl, readLiveListId } from '../../src/share/LiveLists';
import { openPhone } from '../support/localData';
import { startSupabase } from '../support/supabase';

const RED = 'data:image/jpeg;base64,cmVk';
const BLUE = 'data:image/webp;base64,Ymx1ZQ==';

let supabase: Awaited<ReturnType<typeof startSupabase>>;
let online = true;
let traffic: { changes: Record<string, unknown>[]; answer: string }[] = [];
/** Runs once, after the server has answered but before the phone hears it. */
let meanwhile: (() => Promise<unknown>) | null = null;

beforeAll(async () => {
  supabase = await startSupabase();
}, 60_000);

beforeEach(() => {
  online = true;
  traffic = [];
  meanwhile = null;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (url: string, init: { body: string }) => {
    if (!online) throw new TypeError('offline');
    const body = JSON.parse(init.body);
    const answer = await supabase.rpc(url.split('/').pop() as string, body);
    traffic.push({ changes: body.p_changes ?? [], answer: JSON.stringify(answer) });
    const hook = meanwhile;
    meanwhile = null;
    await hook?.();
    return {
      ok: true,
      status: answer === undefined ? 204 : 200,
      json: async () => JSON.parse(answer === undefined ? '' : JSON.stringify(answer)),
    };
  });
});
afterEach(() => vi.unstubAllGlobals());

function phone() {
  const data = openPhone();
  const live = new LiveLists();
  const listSync = new ListSync({
    lists: data.lists,
    store: data.sync,
    live,
    shrink: async (picture) => picture,
    changed: () => {},
  });
  const id = () => data.lists.all()[0]?.id as number;
  return {
    ...data,
    sync: () => listSync.sync(id()),
    add: (name: string, picture: string | null = null) => data.items.add(id(), name, picture),
    item: (name: string) => {
      const item = data.items.listAll(id()).find((each) => each.name === name);
      if (!item) throw new Error(`No ${name}`);
      return item as { id: number; name: string; picture: string | null; done: boolean };
    },
    names: () =>
      data.items
        .listAll(id())
        .map((item) => (item.done ? `${item.name} ✓` : item.name))
        .sort(),
    order: () => data.items.listAll(id()).map((item) => item.name),
    async share(name: string) {
      await data.lists.rename(id(), name);
      return (await listSync.remoteId(id())) as string;
    },
    remoteId: () => data.lists.all()[0]?.remoteId ?? null,
    async join(remoteId: string) {
      const update = await live.sync(remoteId, 0);
      if (!update || update === 'deleted') throw new Error('gone');
      const listId = await data.lists.create(update.name, remoteId);
      await data.sync.receive(listId, { items: [], name: null }, update);
    },
  };
}

const idOf = (remoteId: string) => remoteId.split('.')[0] as string;

async function couple() {
  const wife = phone();
  await wife.add('sabun', RED);
  const remoteId = await wife.share('Temizlik');
  const husband = phone();
  await husband.join(remoteId);
  return { wife, husband, remoteId };
}

describe('a list nobody shared yet', () => {
  it('is stored as soon as there is something in it', async () => {
    const me = phone();
    await me.sync();
    expect(me.remoteId()).toBeNull();
    expect(traffic).toEqual([]);
    await me.add('ekmek', RED);
    await me.sync();
    const remoteId = me.remoteId() as string;
    const other = phone();
    await other.join(remoteId);
    expect(other.names()).toEqual(['ekmek']);
  });

  it('can be shared while it is still empty', async () => {
    const me = phone();
    const remoteId = await me.share('Mutfak');
    const other = phone();
    await other.join(remoteId);
    expect(other.lists.all().map((list) => list.name)).toEqual(['Mutfak']);
  });

  it('keeps a name given while it was being stored', async () => {
    const me = phone();
    await me.add('ekmek');
    meanwhile = () => me.lists.rename(me.lists.all()[0]?.id as number, 'Mutfak');
    await me.sync();
    const other = phone();
    await other.join(me.remoteId() as string);
    expect(other.lists.all()[0]?.name).toBe('Mutfak');
  });
});

describe('a list two people keep together', () => {
  it('shows each other’s additions, edits, ticks and deletions', async () => {
    const { wife, husband } = await couple();
    expect(husband.lists.all().map((list) => list.name)).toEqual(['Temizlik']);
    expect(husband.item('sabun').picture).toBe(RED);

    await husband.add('çamaşır suyu', BLUE);
    await husband.items.toggleDone(husband.item('sabun').id);
    await husband.sync();
    await wife.sync();
    expect(wife.names()).toEqual(['sabun ✓', 'çamaşır suyu']);
    expect(wife.item('çamaşır suyu').picture).toBe(BLUE);

    await wife.items.remove(wife.item('sabun').id);
    await wife.items.update(wife.item('çamaşır suyu').id, 'sünger', null);
    await wife.lists.rename(wife.lists.all()[0]?.id as number, 'Banyo');
    await wife.sync();
    await husband.sync();
    expect(husband.names()).toEqual(['sünger']);
    expect(husband.item('sünger').picture).toBeNull();
    expect(husband.lists.all()[0]?.name).toBe('Banyo');
  });

  it('has the same order for everyone', async () => {
    const { wife, husband, remoteId } = await couple();
    await wife.add('sünger');
    await wife.add('deterjan');
    await wife.sync();
    await husband.sync();
    const start = ['deterjan', 'sünger', 'sabun'];
    expect([wife.order(), husband.order()]).toEqual([start, start]);

    await wife.items.move(wife.item('sabun').id, null, wife.item('deterjan').id);
    // At the same time, something else about the same item changes.
    await husband.items.toggleDone(husband.item('deterjan').id);
    await husband.items.toggleDone(husband.item('deterjan').id);
    await husband.sync();
    await wife.sync();
    await husband.sync();
    const moved = ['sabun', 'deterjan', 'sünger'];
    const newcomer = phone();
    await newcomer.join(remoteId);
    expect([wife.order(), husband.order(), newcomer.order()]).toEqual([moved, moved, moved]);

    // The one who joined can move things as well, and a new name leaves them in place.
    await husband.items.move(
      husband.item('sünger').id,
      husband.item('sabun').id,
      husband.item('deterjan').id,
    );
    await husband.sync();
    await wife.items.update(wife.item('sünger').id, 'bez');
    await wife.sync();
    await husband.sync();
    expect([wife.order(), husband.order()]).toEqual([
      ['sabun', 'bez', 'deterjan'],
      ['sabun', 'bez', 'deterjan'],
    ]);
  });

  it('is not put back in the old order by an app from before items could be moved', async () => {
    const { wife, husband, remoteId } = await couple();
    await wife.add('sünger');
    await wife.sync();
    await husband.sync();
    const live = new LiveLists();
    const old = (await live.sync(remoteId, 0)) as {
      items: { id: string; name: string; created: number }[];
    };
    const soap = old.items.find((item) => item.name === 'sabun');
    await wife.items.move(wife.item('sabun').id, null, wife.item('sünger').id);
    await wife.sync();
    await live.sync(remoteId, 0, null, [
      { id: soap?.id as string, name: 'kalıp sabun', created: soap?.created as number },
    ]);
    await wife.sync();
    await husband.sync();
    expect([wife.order(), husband.order()]).toEqual([
      ['kalıp sabun', 'sünger'],
      ['kalıp sabun', 'sünger'],
    ]);
  });

  it('keeps both changes when two people edit the same item', async () => {
    const { wife, husband } = await couple();
    await wife.items.update(wife.item('sabun').id, 'sıvı sabun', RED);
    await husband.items.toggleDone(husband.item('sabun').id);
    await wife.sync();
    await husband.sync();
    await wife.sync();
    expect(wife.names()).toEqual(['sıvı sabun ✓']);
    expect(husband.names()).toEqual(['sıvı sabun ✓']);
  });

  it('keeps changes made offline and sends them later', async () => {
    const { wife, husband } = await couple();
    online = false;
    await husband.add('deterjan');
    expect(await husband.sync()).toBe('offline');
    expect(husband.names()).toEqual(['deterjan', 'sabun']);
    online = true;
    expect(await husband.sync()).toBe('done');
    await wife.sync();
    expect(wife.names()).toEqual(['deterjan', 'sabun']);
  });

  it('reports the newest result when the connection returns during an exchange', async () => {
    const { wife, husband } = await couple();
    await husband.add('deterjan');
    online = false;
    const failing = husband.sync();
    const retry = husband.sync();
    expect(await failing).toBe('offline');
    online = true;
    expect(await retry).toBe('done');
    await wife.sync();
    expect(wife.names()).toEqual(['deterjan', 'sabun']);
  });

  it('does not bring back an item somebody else deleted', async () => {
    const { wife, husband } = await couple();
    await wife.items.remove(wife.item('sabun').id);
    await husband.items.update(husband.item('sabun').id, 'kalıp sabun', BLUE);
    await wife.sync();
    await husband.sync();
    await wife.sync();
    expect(husband.names()).toEqual([]);
    expect(wife.names()).toEqual([]);
  });

  it('does not lose an edit made while an exchange is under way', async () => {
    const { wife, husband } = await couple();
    await husband.items.update(husband.item('sabun').id, 'sabun', BLUE);
    await husband.sync();
    const soap = wife.item('sabun').id;
    meanwhile = () => wife.items.toggleDone(soap);
    await wife.sync();
    await husband.sync();
    expect(wife.names()).toEqual(['sabun ✓']);
    expect(wife.item('sabun').picture).toBe(BLUE);
    expect(husband.names()).toEqual(['sabun ✓']);
  });

  it('removes an item that was deleted while it was being sent', async () => {
    const { wife, husband } = await couple();
    await wife.add('yanlış');
    const mistake = wife.item('yanlış').id;
    meanwhile = () => wife.items.remove(mistake);
    await wife.sync();
    await husband.sync();
    expect(wife.names()).toEqual(['sabun']);
    expect(husband.names()).toEqual(['sabun']);
  });

  it('sends pictures only when they are new', async () => {
    const { wife, husband } = await couple();
    traffic = [];
    await wife.items.toggleDone(wife.item('sabun').id);
    await wife.sync();
    await husband.sync();
    expect(traffic).toHaveLength(2);
    expect(JSON.stringify(traffic)).not.toContain('picture');
    expect(husband.item('sabun').picture).toBe(RED);
  });

  it('stops asking and saving when nothing changed', async () => {
    const { husband } = await couple();
    await husband.sync();
    const saves = husband.saves();
    traffic = [];
    await husband.sync();
    expect(traffic).toHaveLength(1);
    expect(husband.saves()).toBe(saves);
  });

  it('sends a long list in groups', async () => {
    const wife = phone();
    for (let i = 0; i < 20; i++) await wife.add(`item ${i}`);
    const husband = phone();
    await husband.join(await wife.share('Long'));
    expect(husband.names()).toHaveLength(20);
  });

  it('brings a list back under the same link after it was erased for being unused', async () => {
    const { wife, husband, remoteId } = await couple();
    await wife.add('sünger', BLUE);
    await wife.sync();
    await husband.sync();
    await supabase.db.query('DELETE FROM live_lists WHERE id = $1', [idOf(remoteId)]);
    expect(await wife.sync()).toBe('done');
    expect(wife.remoteId()).toBe(remoteId);
    await husband.add('deterjan');
    expect(await husband.sync()).toBe('done');
    await wife.sync();
    for (const each of [wife, husband]) {
      expect(each.names()).toEqual(['deterjan', 'sabun', 'sünger']);
      expect(each.item('sünger').picture).toBe(BLUE);
    }
    const newcomer = phone();
    await newcomer.join(remoteId);
    expect(newcomer.names()).toEqual(['deterjan', 'sabun', 'sünger']);
  });
});

describe('privacy', () => {
  it('never shows the database a name, a picture or the key', async () => {
    const { wife, husband, remoteId } = await couple();
    await wife.lists.rename(wife.lists.all()[0]?.id as number, 'Banyo');
    await wife.add('peynir', BLUE);
    await wife.sync();
    await husband.sync();
    expect(husband.names()).toEqual(['peynir', 'sabun']);
    const stored = await supabase.db.query(
      `SELECT l.name AS list, i.* FROM live_lists l JOIN live_items i ON i.list_id = l.id
       WHERE l.id = $1`,
      [idOf(remoteId)],
    );
    expect(stored.rows).toHaveLength(2);
    const seen = JSON.stringify([stored.rows, traffic]);
    for (const secret of ['Banyo', 'Temizlik', 'sabun', 'peynir', 'data:', 'cmVk', 'Ymx1ZQ']) {
      expect(seen).not.toContain(secret);
    }
    expect(seen).not.toContain(remoteId.split('.')[1]);
  });

  it('does not open for somebody with another key', async () => {
    const { remoteId } = await couple();
    const wrong = `${idOf(remoteId)}.${'A'.repeat(22)}`;
    await expect(new LiveLists().sync(wrong, 0)).rejects.toThrow();
  });

  it('erases pictures as soon as an item is deleted or its picture replaced', async () => {
    const { wife, remoteId } = await couple();
    const pictures = async () =>
      (
        await supabase.db.query('SELECT 1 FROM live_items WHERE list_id = $1 AND picture <> $2', [
          idOf(remoteId),
          '',
        ])
      ).rows.length;
    expect(await pictures()).toBe(1);
    await wife.items.remove(wife.item('sabun').id);
    await wife.sync();
    expect(await pictures()).toBe(0);
  });

  it('erases a deleted list in the database and on every phone', async () => {
    const { wife, husband, remoteId } = await couple();
    await new LiveLists().delete(remoteId);
    const { rows } = await supabase.db.query('SELECT * FROM live_items WHERE list_id = $1', [
      idOf(remoteId),
    ]);
    expect(rows).toEqual([]);
    await husband.add('deterjan', BLUE);
    expect(await husband.sync()).toBe('deleted');
    expect(await wife.sync()).toBe('deleted');
    for (const phone of [wife, husband]) {
      expect(phone.lists.all().map((list) => list.remoteId)).toEqual([null]);
      expect(phone.names()).toEqual([]);
    }
    expect(
      (await supabase.db.query('SELECT 1 FROM live_items WHERE list_id = $1', [idOf(remoteId)]))
        .rows,
    ).toEqual([]);
  });

  it('does not leave deleted pictures in the file on the phone', async () => {
    const sqlite = phone();
    await sqlite.add('sabun', `data:image/jpeg;base64,${'SECRET'.repeat(2000)}`);
    expect(sqlite.file()).toContain('SECRET');
    await sqlite.items.remove(sqlite.item('sabun').id);
    expect(sqlite.file()).not.toContain('SECRET');
  });

  it('erases lists nobody opened for 30 days, and remembers deleted ones longer', async () => {
    const forgotten = await couple();
    const active = await couple();
    const deleted = await couple();
    await new LiveLists().delete(deleted.remoteId);
    const lastOpened = (remoteId: string, days: number) =>
      supabase.db.query(
        "UPDATE live_lists SET used_at = now() - $2 * interval '1 day' WHERE id = $1",
        [idOf(remoteId), days],
      );
    await lastOpened(forgotten.remoteId, 31);
    await lastOpened(active.remoteId, 29);
    await lastOpened(deleted.remoteId, 31);
    // Just opening the app, without changing anything, keeps a list.
    await active.husband.sync();
    await supabase.db.exec(
      "INSERT INTO shared_lists(items, created_at) VALUES ('[]', now() - interval '31 days'), ('[]', now())",
    );
    await supabase.db.exec('SELECT public.delete_expired_lists()');

    expect((await supabase.db.query('SELECT 1 FROM shared_lists')).rows).toHaveLength(1);
    expect(await new LiveLists().sync(forgotten.remoteId, 0)).toBeNull();
    expect(await active.wife.sync()).toBe('done');
    expect(await deleted.wife.sync()).toBe('deleted');
    const { rows } = await supabase.db.query<{ recent: boolean }>(
      "SELECT used_at > now() - interval '1 hour' AS recent FROM live_lists WHERE id = $1",
      [idOf(active.remoteId)],
    );
    expect(rows).toEqual([{ recent: true }]);
  });
});

describe('the database', () => {
  it('gives visitors no direct access to the tables', async () => {
    for (const table of ['live_lists', 'live_items', 'shared_lists']) {
      await expect(
        supabase.db.transaction(async (tx) => {
          await tx.exec('SET LOCAL ROLE anon');
          await tx.query(`SELECT * FROM public.${table}`);
        }),
      ).rejects.toThrow('permission denied');
    }
  });

  it('offers visitors only the functions the app needs', async () => {
    const { rows } = await supabase.db.query<{ name: string }>(
      `SELECT proname AS name FROM pg_proc WHERE pronamespace = 'public'::regnamespace
       AND has_function_privilege('anon', oid, 'EXECUTE') ORDER BY 1`,
    );
    expect(rows.map((row) => row.name)).toEqual([
      'create_live_list',
      'delete_live_list',
      'get_shared_list',
      'sync_live_list',
    ]);
  });

  it('refuses unusual pictures, long names and full lists', async () => {
    const list = await supabase.rpc('create_live_list', { p_name: 'eA==' });
    const send = (change: object) =>
      supabase.rpc('sync_live_list', {
        p_id: list,
        p_changes: [{ id: crypto.randomUUID(), name: 'eA==', created: 1, ...change }],
      });
    await expect(send({ picture: 'https://example.test/a.jpg' })).rejects.toThrow();
    await expect(send({ name: 'a'.repeat(601) })).rejects.toThrow();
    await supabase.db.query(
      `INSERT INTO live_items(list_id, id, name, created, version, picture_version)
       SELECT $1, gen_random_uuid(), 'eA==', 1, 1, 1 FROM generate_series(1, 500)`,
      [list],
    );
    await expect(send({})).rejects.toThrow('LIST_FULL');
  });

  it('can be set up again without losing anything', async () => {
    const { remoteId } = await couple();
    const { readFileSync } = await import('node:fs');
    await supabase.db.exec(readFileSync('supabase/setup.sql', 'utf8'));
    expect(await new LiveLists().sync(remoteId, 0)).toMatchObject({ name: 'Temizlik' });
  });
});

describe('links', () => {
  it('finds the list in a link, also inside a message', () => {
    vi.stubGlobal('location', { href: 'https://example.test/shoppie/?v=1#x' });
    const id = '11111111-2222-3333-4444-555555555555.abcdefghij_-ABCDEFGHIJ';
    const url = liveListUrl(id, 'tr');
    expect(url).toBe(`https://example.test/shoppie/tr/#l=${id}`);
    expect(readLiveListId(`Temizlik ${url}`)).toBe(id);
    vi.stubGlobal('location', { href: url });
    expect(liveListUrl(id, 'nl')).toBe(`https://example.test/shoppie/nl/#l=${id}`);
    expect(readLiveListId('Cleaning')).toBeNull();
    expect(readLiveListId('#l=abc')).toBeNull();
    expect(readLiveListId(url.slice(0, -1))).toBeNull();
  });

  it('refuses unsafe content from others', async () => {
    const live = new LiveLists();
    const remoteId = await live.create('x');
    const item = { id: crypto.randomUUID(), name: 'x', done: false, created: 1 };
    await live.sync(remoteId, 0, null, [{ ...item, picture: 'https://example.test/track.gif' }]);
    await expect(live.sync(remoteId, 0)).rejects.toThrow(TypeError);
  });
});
