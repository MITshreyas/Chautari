import { DatabaseSync } from 'node:sqlite';
import { closeSync, openSync } from 'node:fs';

export function openStorage(path) {
  closeSync(openSync(path, 'a', 0o600));
  const database = new DatabaseSync(path);
  database.exec(`
    PRAGMA journal_mode = DELETE;
    PRAGMA synchronous = FULL;
    CREATE TABLE IF NOT EXISTS marketplace (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      revision INTEGER NOT NULL,
      state TEXT NOT NULL
    );
  `);
  const read = database.prepare('SELECT revision, state FROM marketplace WHERE id = 1');
  const insert = database.prepare('INSERT INTO marketplace VALUES (1, 1, ?)');
  const update = database.prepare('UPDATE marketplace SET state = ?, revision = revision + 1 WHERE id = 1 AND revision = ?');
  let revision = read.get()?.revision;
  return {
    load() {
      const row = read.get();
      revision = row?.revision;
      return row && JSON.parse(row.state);
    },
    save(state) {
      const snapshot = JSON.stringify(state);
      if (revision === undefined) {
        insert.run(snapshot);
        revision = 1;
        return;
      }
      if (!update.run(snapshot, revision).changes) {
        throw new Error('Another process updated the marketplace database. Run one instance per database.');
      }
      revision += 1;
    },
    close() { database.close(); }
  };
}
