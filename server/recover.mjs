import { DatabaseSync } from 'node:sqlite';
import { resolve, join } from 'node:path';
import { mkdirSync } from 'node:fs';

const [, , source, destination] = process.argv;
if (!source || !destination) throw new Error('Provide a SQLite snapshot and a new recovery directory.');
const db = new DatabaseSync(resolve(source), { readOnly:true });
try {
  const result = db.prepare('PRAGMA integrity_check').get();
  if (result.integrity_check !== 'ok') throw new Error('Integrity check failed.');
  const state = JSON.parse(db.prepare('SELECT body FROM store WHERE id=1').get().body);
  const owner = state.users.find(u => u.role === 'Owner' && u.status === 'Active');
  if (!owner || !db.prepare('SELECT 1 FROM credentials WHERE id=?').get(owner.id)) {
    throw new Error('Missing Owner credentials.');
  }
  const count = state.transactions?.length ?? db.prepare('SELECT body FROM branches').all()
    .reduce((sum, row) => sum + JSON.parse(row.body).transactions.length, 0);
  const schema = db.prepare('PRAGMA user_version').get().user_version;
  let unresolved = 0;
  if (schema === 2) {
    if (db.prepare('PRAGMA foreign_key_check').get()) throw new Error('Invalid inventory references.');
    const {expected,actual} = db.prepare(`SELECT (SELECT count(*) FROM products)*(SELECT count(*) FROM branches) expected,
      (SELECT count(*) FROM branch_inventories) actual`).get();
    if (expected !== actual) throw new Error('Missing branch inventory rows.');
    unresolved = db.prepare("SELECT count(*) n FROM legacy_history WHERE kind='transactions'").get().n;
  }
  mkdirSync(resolve(destination), { mode:0o700 });
  db.prepare('VACUUM INTO ?').run(join(resolve(destination),'store.sqlite'));
  console.log('Recovered ' + (count + unresolved) + ' receipts. Set POS_DATA_DIR to ' + resolve(destination));
} finally { db.close(); }
