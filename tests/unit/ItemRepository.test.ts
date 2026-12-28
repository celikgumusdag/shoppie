import { describe, expect, it } from 'vitest';
import { openPhone } from '../support/localData';

const names = (items: { name: string }[]) => items.map((item) => item.name);

describe('lists and items', () => {
  it('stores items and saves after every change', async () => {
    const { items, saves } = openPhone();
    await items.add(1, 'Milk');
    await items.add(1, 'Eggs');
    const [eggs] = items.listAll(1);
    expect(eggs?.name).toBe('Eggs');
    await items.toggleDone(eggs?.id as number);
    expect(names(items.listAll(1))).toEqual(['Milk', 'Eggs']);
    expect(names(items.listUnboughtItems(1))).toEqual(['Milk']);
    expect(saves()).toBe(3);
  });

  it('moves items between others, also when there is no room left', async () => {
    const { items } = openPhone();
    for (const name of ['D', 'C', 'B', 'A']) await items.add(1, name);
    const id = (name: string) => items.listAll(1).find((item) => item.name === name)?.id as number;
    expect(names(items.listAll(1))).toEqual(['A', 'B', 'C', 'D']);
    // Added right after each other, so there is no room in between.
    await items.move(id('D'), id('A'), id('B'));
    expect(names(items.listAll(1))).toEqual(['A', 'D', 'B', 'C']);
    await items.move(id('C'), null, id('A'));
    expect(names(items.listAll(1))).toEqual(['C', 'A', 'D', 'B']);
    await items.move(id('A'), id('B'), null);
    expect(names(items.listAll(1))).toEqual(['C', 'D', 'B', 'A']);
    for (let i = 0; i < 40; i++) {
      const [first, second, third] = items.listAll(1).map((item) => item.id as number);
      await items.move(third as number, first as number, second as number);
    }
    expect(names(items.listAll(1))).toEqual(['C', 'D', 'B', 'A']);
    await items.add(1, 'New');
    expect(names(items.listAll(1))[0]).toBe('New');
  });

  it('keeps lists apart', async () => {
    const { lists, items } = openPhone();
    const cleaning = await lists.create('Cleaning');
    await items.add(1, 'Milk');
    await items.add(cleaning, 'Soap');
    expect(names(items.listAll(1))).toEqual(['Milk']);
    expect(names(items.listAll(cleaning))).toEqual(['Soap']);
    expect(lists.all().map((list) => list.remaining)).toEqual([1, 1]);
    await items.clearAll(cleaning);
    expect(names(items.listAll(1))).toEqual(['Milk']);
    await lists.remove(1);
    expect(names(lists.all())).toEqual(['Cleaning']);
    await lists.remove(cleaning);
    expect(lists.all()).toHaveLength(1);
  });

  it('keeps the order of the lists', async () => {
    const { lists } = openPhone();
    const kitchen = await lists.create('Kitchen');
    const cleaning = await lists.create('Cleaning');
    await lists.reorder([cleaning, 1, kitchen]);
    await lists.create('Garden');
    expect(names(lists.all())).toEqual(['Cleaning', '', 'Kitchen', 'Garden']);
  });

  it('opens a list from before there were several, in the same order', () => {
    const { lists, items } = openPhone(`
      CREATE TABLE items(id INTEGER PRIMARY KEY, name TEXT NOT NULL, picture TEXT, done INTEGER NOT NULL DEFAULT 0);
      INSERT INTO items(name, picture, done) VALUES ('Old', 'data:x', 0), ('Bought', NULL, 1), ('New', NULL, 0);
    `);
    expect(lists.all()).toEqual([{ id: 1, name: '', remoteId: null, remaining: 2 }]);
    expect(names(items.listAll(1))).toEqual(['New', 'Old', 'Bought']);
    expect(items.listAll(1)[1]?.picture).toBe('data:x');
  });
});
