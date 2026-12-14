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
    // Branches only stock assigned products. Every product and every recorded
    // movement must still have a corresponding inventory row.
    const missing = db.prepare(`SELECT 1 FROM products p WHERE NOT EXISTS
      (SELECT 1 FROM branch_inventories i WHERE i.product_id=p.id)
      UNION ALL SELECT 1 FROM stock_movements m WHERE NOT EXISTS
      (SELECT 1 FROM branch_inventories i WHERE i.product_id=m.product_id AND i.branch_id=m.branch_id)
      LIMIT 1`).get();
    if (missing) throw new Error('Missing branch inventory rows.');
    unresolved = db.prepare("SELECT count(*) n FROM legacy_history WHERE kind='transactions'").get().n;
  }
  mkdirSync(resolve(destination), { mode:0o700 });
  const restored = join(resolve(destination),'store.sqlite');
  db.prepare('VACUUM INTO ?').run(restored);
  // A restored snapshot must never re-enable sharing or resurrect revoked credentials.
  const copy = new DatabaseSync(restored);
  try {
    copy.exec('DROP TABLE IF EXISTS register_devices; DROP TABLE IF EXISTS register_sharing;');
  } finally { copy.close(); }
  console.log('Recovered ' + (count + unresolved) + ' receipts. Set POS_DATA_DIR to ' + resolve(destination));
} finally { db.close(); }
