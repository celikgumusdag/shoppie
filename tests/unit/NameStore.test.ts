import { describe, expect, it } from 'vitest';
import { openPhone } from '../support/localData';

describe('names used before', () => {
  it('keeps them after the item is gone, the most used first', async () => {
    const { items } = openPhone();
    for (const name of ['Milk', 'Eggs', 'milk']) await items.add(1, name, 'data:x');
    await items.clearAll(1);
    expect(items.names.all()).toEqual(['milk', 'Eggs']);
  });

  it('starts with the items that were there before this existed', () => {
    const { items } = openPhone(`
      CREATE TABLE items(id INTEGER PRIMARY KEY, name TEXT NOT NULL, picture TEXT, done INTEGER NOT NULL DEFAULT 0);
      INSERT INTO items(name) VALUES ('Süt'), ('süt'), ('Ekmek');
    `);
    expect(items.names.all()).toEqual(['Ekmek', 'Süt']);
  });

  it('forgets a typing mistake once it is corrected', async () => {
    const { items } = openPhone();
    await items.add(1, 'Mlik');
    const id = items.listAll(1)[0]?.id as number;
    await items.update(id, 'Milk');
    expect(items.names.all()).toEqual(['Milk']);
    await items.update(id, 'milk');
    await items.update(id, 'milk', 'data:x');
    expect(items.names.all()).toEqual(['milk']);
  });

  it('does not grow forever', async () => {
    const { items } = openPhone();
    for (let i = 0; i < 305; i++) await items.add(1, `Item ${i}`);
    const names = items.names.all();
    expect(names).toHaveLength(300);
    expect(names).toContain('Item 304');
    expect(names).not.toContain('Item 0');
  });
});
