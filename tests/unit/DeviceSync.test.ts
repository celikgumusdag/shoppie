import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { DeviceSync } from '../../src/share/DeviceSync';
import { ListSync } from '../../src/share/ListSync';
import { LiveLists, newRemoteId } from '../../src/share/LiveLists';
import { openPhone } from '../support/localData';
import { startSupabase } from '../support/supabase';

let supabase: Awaited<ReturnType<typeof startSupabase>>;
let online = true;

beforeAll(async () => {
  supabase = await startSupabase();
}, 60_000);

beforeEach(() => {
  online = true;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (url: string, init: { body: string }) => {
    if (!online) throw new TypeError('offline');
    const answer = await supabase.rpc(url.split('/').pop() as string, JSON.parse(init.body));
    return { ok: true, status: answer === undefined ? 204 : 200, json: async () => answer };
  });
});
afterEach(() => vi.unstubAllGlobals());

/** Safari, or the app on the home screen: each has a storage of its own. */
function side(isApp = false) {
  const data = openPhone();
  const live = new LiveLists();
  const listSync = new ListSync({
    lists: data.lists,
    store: data.sync,
    live,
    shrink: async (picture) => picture,
    changed: () => {},
  });
  let appSeen = 0;
  const device = new DeviceSync({
    isApp,
    appSeen: (time) => {
      appSeen = time;
    },
    store: data.device,
    lists: data.lists,
    listSync,
    live,
    changed: () => {},
  });
  const find = (name: string) => {
    const list = data.lists.all().find((each) => each.name === name);
    if (!list) throw new Error(`No ${name}`);
    return list;
  };
  return {
    ...data,
    device,
    appSeen: () => appSeen,
    live,
    find,
    names: () =>
      data.lists
        .all()
        .map((list) => list.name)
        .sort(),
    items: (name: string) => data.items.listAll(find(name).id).map((item) => item.name),
    async add(name: string, item: string) {
      const id = await data.lists.create(name);
      await data.items.add(id, item);
      await listSync.sync(id);
      await device.send();
    },
    adopt: (remoteId: string) => listSync.adopt(remoteId),
    async sync() {
      await device.sync();
      for (const list of data.lists.all()) await listSync.sync(list.id);
      await device.send();
    },
  };
}

async function pair() {
  const key = newRemoteId();
  const safari = side();
  const app = side(true);
  await safari.device.connect(key);
  await app.device.connect(key);
  return { safari, app, key };
}

it('gives the app the lists of Safari, and the other way around', async () => {
  const { safari, app } = await pair();
  await safari.add('AH', 'milk');
  await safari.add('Action', 'soap');
  await app.sync();
  expect(app.names()).toEqual(['AH', 'Action']);
  expect(app.items('AH')).toEqual(['milk']);

  await app.add('Kitchen', 'salt');
  await safari.sync();
  expect(safari.names()).toContain('Kitchen');
  expect(safari.items('Kitchen')).toEqual(['salt']);
});

it('passes on a list that somebody else sent', async () => {
  const { safari, app } = await pair();
  const wife = side();
  await wife.add('Y', 'bread');
  await app.add('X', 'milk');

  await safari.adopt(wife.find('Y').remoteId as string);
  await safari.sync();
  await app.sync();
  expect(app.names()).toEqual(expect.arrayContaining(['X', 'Y']));
  expect(app.items('Y')).toEqual(['bread']);
  expect(safari.names()).toEqual(expect.arrayContaining(['X', 'Y']));
  // Nothing of the couple's other lists reaches her.
  await wife.sync();
  expect(wife.names()).not.toContain('X');
});

it('removes a list on both sides, but not for others, and can take it back', async () => {
  const { safari, app } = await pair();
  const wife = side();
  await wife.add('Y', 'bread');
  const link = wife.find('Y').remoteId as string;
  await safari.adopt(link);
  await safari.sync();
  await app.sync();

  await app.lists.remove(app.find('Y').id);
  await app.device.send();
  await safari.sync();
  expect(safari.names()).not.toContain('Y');
  await wife.sync();
  expect(wife.items('Y')).toEqual(['bread']);

  await safari.adopt(link);
  await safari.sync();
  await app.sync();
  expect(app.items('Y')).toEqual(['bread']);
});

it('drops a list that was deleted for everyone', async () => {
  const { safari, app } = await pair();
  await safari.add('Old', 'milk');
  await safari.add('New', 'soap');
  await safari.live.delete(safari.find('Old').remoteId as string);
  await app.sync();
  expect(app.names()).not.toContain('Old');
  expect(app.names()).toContain('New');
  await safari.sync();
  expect(safari.names()).not.toContain('Old');
});

it('catches up after being offline, and after the database forgot the device', async () => {
  const { safari, app, key } = await pair();
  await safari.add('AH', 'milk');
  await app.sync();
  online = false;
  await app.add('Kitchen', 'salt');
  await safari.sync();
  expect(safari.names()).toContain('AH');
  online = true;
  await supabase.db.query('DELETE FROM public.live_lists WHERE id = $1', [key.split('.')[0]]);
  await app.sync();
  await safari.sync();
  await app.sync();
  for (const each of [safari, app]) {
    expect(each.names()).toEqual(expect.arrayContaining(['AH', 'Kitchen']));
    expect(each.names().filter((name) => name === 'AH')).toHaveLength(1);
  }
});

it('keeps the same list once when both sides already had it', async () => {
  const wife = side();
  await wife.add('Y', 'bread');
  const link = wife.find('Y').remoteId as string;
  const { safari, app } = await pair();
  await safari.adopt(link);
  await app.adopt(link);
  await safari.sync();
  await app.sync();
  await safari.sync();
  expect(app.names().filter((name) => name === 'Y')).toHaveLength(1);
  await app.lists.remove(app.find('Y').id);
  await app.sync();
  await safari.sync();
  expect(safari.names()).not.toContain('Y');
});

it('lets Safari know when the app was open, also without lists, and not every time', async () => {
  const { safari, app, key } = await pair();
  await safari.sync();
  expect(safari.appSeen()).toBe(0);
  const start = Date.now();
  await app.sync();
  await safari.sync();
  expect(safari.appSeen()).toBeGreaterThanOrEqual(start);

  const first = safari.appSeen();
  await app.sync();
  await safari.sync();
  expect(safari.appSeen()).toBe(first);
  const live = new LiveLists();
  await live.sync(key, 0, String(start - 7 * 3_600_000));
  await app.sync();
  await safari.sync();
  expect(safari.appSeen()).toBeGreaterThanOrEqual(start);
});

it('stores nothing for somebody who only has a look', async () => {
  const { safari, key } = await pair();
  await safari.sync();
  const { rows } = await supabase.db.query('SELECT 1 FROM public.live_lists WHERE id = $1', [
    key.split('.')[0],
  ]);
  expect(rows).toHaveLength(0);
});
