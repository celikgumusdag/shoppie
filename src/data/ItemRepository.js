export class ShoppingItem {
  constructor({ id = null, name, picture = null, done = false }) {
    this.id = id;
    this.name = name;
    this.picture = picture;
    this.done = Boolean(done);
  }
}

export class ItemRepository {
  constructor(sqlDb, storage = null, onPersistError = null) {
    this.db = sqlDb;
    this.storage = storage;
    this.onPersistError = onPersistError;
  }

  initSchema() {
    this.db.run(
      'CREATE TABLE IF NOT EXISTS items(' +
        'id INTEGER PRIMARY KEY,' +
        'name TEXT NOT NULL,' +
        'picture TEXT,' +
        'done INTEGER NOT NULL DEFAULT 0' +
      ')'
    );
  }

  listAll() {
    const res = this.db.exec('SELECT id, name, picture, done FROM items ORDER BY done, id DESC');
    const rows = res.length ? res[0].values : [];
    return rows.map(([id, name, picture, done]) => new ShoppingItem({ id, name, picture, done }));
  }

  listUnboughtNames() {
    const res = this.db.exec('SELECT name FROM items WHERE done = 0 ORDER BY id DESC');
    return res.length ? res[0].values.map(r => r[0]) : [];
  }

  listUnboughtItems() {
    const res = this.db.exec(
      'SELECT id, name, picture, done FROM items WHERE done = 0 ORDER BY id DESC'
    );
    const rows = res.length ? res[0].values : [];
    return rows.map(([id, name, picture, done]) => new ShoppingItem({ id, name, picture, done }));
  }

  async add(name, picture = null) {
    this.db.run('INSERT INTO items(name, picture) VALUES(?, ?)', [name, picture]);
    await this.#persist();
  }

  async update(id, name, picture = null) {
    this.db.run('UPDATE items SET name = ?, picture = ? WHERE id = ?', [name, picture, id]);
    await this.#persist();
  }

  async toggleDone(id) {
    this.db.run('UPDATE items SET done = 1 - done WHERE id = ?', [id]);
    await this.#persist();
  }

  async remove(id) {
    this.db.run('DELETE FROM items WHERE id = ?', [id]);
    await this.#persist();
  }

  async clearAll() {
    this.db.run('DELETE FROM items');
    await this.#persist();
  }

  async #persist() {
    if (!this.storage) return;
    try {
      await this.storage.saveBytes(this.db.export());
    } catch (err) {
      this.onPersistError?.(err);
    }
  }
}
