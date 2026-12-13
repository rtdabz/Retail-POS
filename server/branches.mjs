import { createInventoryTables, inventoryStore } from './inventory.mjs';
import { randomUUID } from 'node:crypto';
import { createEngine } from '../src/services/storeEngine.ts';
import { roundKg } from '../src/utils/unitConversion.ts';

function requireValid(condition, message) {
  if (!condition) throw new Error(message);
}

function field(value, max) {
  requireValid(typeof value === 'string' && value.trim() && value.length <= max, 'Check branch details and required fields.');
  return value.trim();
}

// Hydrate a single authorized register for the existing domain engine.
// Catalog, balances and movements are persisted separately from operational JSON.
export function branchStore(db, emptyStore) {
  function list() {
    return db.prepare('SELECT id, code, name, address, contact, active, managerId, employeeIds, createdAt FROM branches ORDER BY rowid')
      .all().map(b => ({ ...b, active: Boolean(b.active), employeeIds: JSON.parse(b.employeeIds) }));
  }

  let inventory;
  function write(id, state, before, operation) {
    const { users, suppliers, products, stockMovements, ...local } = state;
    if (before) inventory.save(id,state,before,operation);
    for (const key of ['transactions','purchaseOrders','shifts']) {
      for (const item of local[key]) {
        requireValid(item.branchId === id, 'Wrong branch for record.');
      }
    }
    const { branchName, storeAddress, storeContact, storeName } = state.settings;
    db.prepare('UPDATE branches SET body=?, name=?, address=?, contact=? WHERE id=?')
      .run(JSON.stringify(local), branchName, storeAddress, storeContact, id);
    return { users, suppliers, storeName };
  }

  function read(branch, shared) {
    const local = JSON.parse(db.prepare('SELECT body FROM branches WHERE id=?').get(branch.id).body);
    const { users, suppliers, storeName } = shared;
    return { ...local, users, suppliers, ...inventory.read(branch.id),
      settings: { ...local.settings, storeName, branchName: branch.name, storeAddress: branch.address, storeContact: branch.contact } };
  }

  function importBranch(id, state) {
    // Branch labels and register names alone cannot establish historical ownership.
    const lastNumber = (records,field,prefix) => records.reduce((max,r)=>{
      const number = r[field]?.startsWith(prefix) ? Number(r[field].slice(prefix.length)) : 0;
      return Number.isSafeInteger(number) ? Math.max(max,number) : max;
    },0);
    state.receiptFloor = lastNumber(state.transactions,'receiptNo','TXN-')+1;
    state.orderFloor = lastNumber(state.purchaseOrders,'poNumber','PO-')+1;
    const storeLegacy = db.prepare('INSERT INTO legacy_history VALUES(?,?)');
    const legacyCount = db.prepare('SELECT count(*) n FROM legacy_history WHERE kind=?');
    for (const key of ['transactions','stockMovements','purchaseOrders','shifts']) {
      const records = state[key] ?? [];
      const previous = legacyCount.get(key).n;
      state[key] = records.filter(record => {
        if (record.branchId === id) return true;
        storeLegacy.run(key,JSON.stringify(record));
        return false;
      });
      requireValid(state[key].length + legacyCount.get(key).n - previous === records.length,'Historical record count mismatch.');
    }
    inventory.initialize(id,state.products,state.stockMovements);
    const shared = write(id,state);
    const saved = JSON.parse(db.prepare('SELECT body FROM branches WHERE id=?').get(id).body);
    for (const key of ['transactions','purchaseOrders','shifts']) {
      requireValid(JSON.stringify(saved[key])===JSON.stringify(state[key]),'Historical record mismatch.');
    }
    return shared;
  }

  function initialize(state) {
    const owner = state.users.find(u => u.role === 'Owner');
    const employees = state.users.filter(u => ['Cashier','Branch Manager'].includes(u.role)).map(u => u.id);
    db.prepare("INSERT INTO branches(id,code,managerId,employeeIds,createdAt) VALUES('main','MAIN',?,?,?)")
      .run(owner.id, JSON.stringify(employees), new Date().toISOString());
    inventory.addCatalog(state.products.map(p=>inventory.split(p).catalog));
    return importBranch('main', state);
  }

  db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
  try {
    const version = db.prepare('PRAGMA user_version').get().user_version;
    requireValid(version <= 2, 'Unsupported database version.');
    if (version === 0) {
      db.exec(`
        CREATE TABLE branches (
          id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE COLLATE NOCASE,
          name TEXT, address TEXT, contact TEXT, active INTEGER NOT NULL DEFAULT 1,
          managerId TEXT NOT NULL, employeeIds TEXT NOT NULL, createdAt TEXT NOT NULL, body TEXT
        );
        CREATE TABLE transfers (
          id TEXT PRIMARY KEY, requestId TEXT NOT NULL UNIQUE,
          sourceId TEXT NOT NULL REFERENCES branches(id), destinationId TEXT NOT NULL REFERENCES branches(id),
          lines TEXT NOT NULL, sentAt TEXT NOT NULL, sentBy TEXT NOT NULL, receivedAt TEXT, receivedBy TEXT,
          CHECK(sourceId <> destinationId)
        );
        CREATE INDEX transfers_source ON transfers(sourceId);
        CREATE INDEX transfers_destination ON transfers(destinationId);
        ALTER TABLE audit ADD COLUMN branchId TEXT;
      `);
    }
    if (version < 2) createInventoryTables(db);
    inventory = inventoryStore(db);
    if (version < 2) {
      const row = db.prepare('SELECT body FROM store WHERE id=1').get();
      if (row) {
        let shared = JSON.parse(row.body);
        if (version === 0) {
          shared = initialize(shared);
        } else {
          const { products, ...accounts } = shared;
          inventory.addCatalog(products);
          const locations = list();
          requireValid(locations.length > 0, 'Store has no branches.');
          for (const branch of locations) {
            const {stock,...local} = JSON.parse(db.prepare('SELECT body FROM branches WHERE id=?').get(branch.id).body);
            const balances = new Map(stock.map(r=>[r.id,r]));
            requireValid(balances.size===stock.length, 'Duplicate stock row.');
            const catalog = products.map(p=>{
              const balance = balances.get(p.id);
              balances.delete(p.id);
              return {...p,stockKg:0,reorderPointKg:local.settings.defaultReorderPoint,...balance};
            });
            requireValid(!balances.size, 'Stock without a catalog product.');
            Object.assign(local.settings,{branchName:branch.name,storeAddress:branch.address,storeContact:branch.contact});
            importBranch(branch.id,{...local,...accounts,products:catalog});
          }
          if (!locations.some(b=>b.id==='main' || b.code.toUpperCase()==='MAIN')) {
            const owner = accounts.users.find(u=>u.role==='Owner');
            requireValid(owner, 'Missing owner for Main Branch.');
            const state = emptyStore();
            state.settings.branchName = 'Main Branch';
            state.settings.registerId = 'MAIN';
            db.prepare("INSERT INTO branches(id,code,managerId,employeeIds,createdAt) VALUES('main','MAIN',?,'[]',?)")
              .run(owner.id,new Date().toISOString());
            initializeEmpty('main',state);
          }
          for (const t of db.prepare('SELECT id,lines FROM transfers').all()) {
            const lines = JSON.parse(t.lines);
            inventory.addLines(t.id,lines);
            requireValid(JSON.stringify(linesFor(t.id))===JSON.stringify(lines),'Transfer line mismatch.');
          }
          shared = accounts;
        }
        db.prepare('UPDATE store SET body=?, version=version+1 WHERE id=1').run(JSON.stringify(shared));
      }
      db.exec('ALTER TABLE transfers DROP COLUMN lines; PRAGMA user_version=2');
      requireValid(!db.prepare('PRAGMA foreign_key_check').get(), 'Invalid inventory references.');
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  function linesFor(id) {
    return db.prepare('SELECT body FROM transfer_lines WHERE transfer_id=? ORDER BY rowid').all(id).map(r=>JSON.parse(r.body));
  }
  function history(id) {
    return db.prepare('SELECT * FROM transfers WHERE sourceId=? OR destinationId=? ORDER BY rowid DESC').all(id,id)
      .map(t => ({ ...t, lines: linesFor(t.id), status: t.receivedAt ? 'Received' : 'In transit' }));
  }

  function initializeEmpty(id,state) {
    inventory.initialize(id,[],[]);
    write(id,state);
  }

  // Membership is independent of role. Only an explicit Owner edit resolves a legacy designation.
  function assign(user, ids, shared, previous) {
    const profiles = list();
    // An Owner can prepare a manager before the location exists. No membership means no login.
    if (!previous && user.role === 'Branch Manager' && Array.isArray(ids) && ids.length === 0) return;
    const selected = profiles.filter(b => Array.isArray(ids) && ids.includes(b.id));
    requireValid(Array.isArray(ids) && selected.length === ids.length &&
      selected.every(b => b.active || b.employeeIds.includes(user.id)) &&
      (user.status === 'Inactive' || selected.some(b => b.active)), 'Choose distinct branches including an active location.');
    const owner = shared.users.find(u => u.role === 'Owner');
    for (const b of profiles) {
      const had = b.employeeIds.includes(user.id), has = ids.includes(b.id);
      if (had && (!has || user.status === 'Inactive' || previous?.role !== user.role)) {
        requireValid(!read(b,shared).shifts.some(s => s.userId === user.id && !s.closed), 'Close affected shifts first.');
      }
      const release = b.managerId === user.id && (!has || user.role !== 'Branch Manager' || user.status !== 'Active');
      if (had === has && !release) continue;
      const employees = b.employeeIds.filter(id => id !== user.id);
      if (has) employees.push(user.id);
      db.prepare('UPDATE branches SET employeeIds=?, managerId=? WHERE id=?')
        .run(JSON.stringify(employees),release ? owner.id : b.managerId,b.id);
    }
  }

  function save(input, shared, now) {
    const branches = list();
    const old = branches.find(b => b.id === input.id);
    requireValid(input.id === undefined || old, 'Unknown branch.');
    const id = old?.id ?? randomUUID();
    const code = field(input.code,24).toUpperCase();
    requireValid(/^[A-Z0-9_-]+$/.test(code) && !branches.some(b => b.id !== id && b.code === code), 'Choose a unique branch code using letters, numbers, - or _.');
    const name = field(input.name,100), address = field(input.address,300), contact = field(input.contact,40);
    const { managerId, employeeIds, active } = input;
    requireValid(typeof active === 'boolean' && Array.isArray(employeeIds) &&
      employeeIds.every(uid => shared.users.some(u => !u.archivedAt && ['Cashier','Branch Manager'].includes(u.role) && u.id === uid)), 'Check staff assignments.');
    requireValid(shared.users.some(u => !u.archivedAt && u.status === 'Active' && u.id === managerId &&
      (u.role === 'Owner' || (u.role === 'Branch Manager' && employeeIds.includes(u.id)))), 'Choose an active manager with branch access.');
    requireValid(active || branches.some(b => b.active && b.id !== id), 'Keep at least one branch active.');
    if (old) {
      const shifts = read(old,shared).shifts.filter(s => !s.closed);
      requireValid(shifts.every(s => active && (!old.employeeIds.includes(s.userId) || employeeIds.includes(s.userId))), 'Close affected shifts first.');
      requireValid(active || !history(id).some(t => !t.receivedAt), 'Receive outstanding transfers first.');
    }
    db.prepare(`INSERT INTO branches(id,code,name,address,contact,active,managerId,employeeIds,createdAt)
      VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET code=excluded.code,name=excluded.name,
      address=excluded.address,contact=excluded.contact,active=excluded.active,managerId=excluded.managerId,
      employeeIds=excluded.employeeIds`).run(id,code,name,address,contact,Number(active),managerId,JSON.stringify([...new Set(employeeIds)]),now);
    if (!old) {
      const state = emptyStore();
      Object.assign(state.settings, { branchName: name, storeAddress: address, storeContact: contact, registerId: code });
      initializeEmpty(id,state);
    }
    return id;
  }

  // Prepare zero balances in the receipt transaction, before the engine records movements.
  function prepareReceipt(id, transferId, state) {
    requireValid(db.prepare('SELECT 1 FROM transfers WHERE id=? AND destinationId=? AND receivedAt IS NULL')
      .get(transferId,id), 'Transfer unavailable or already received.');
    const assigned = new Set(state.products.map(p => p.id));
    for (const {productId} of linesFor(transferId)) {
      if (!assigned.has(productId)) inventory.assignProduct(id,productId,state.settings.defaultReorderPoint,true);
    }
  }

  function transfer(action, input, branch, engine, user, now) {
    const sending = action === 'sendTransfer';
    let id, lines;
    if (sending) {
      requireValid(input.sourceId === branch.id && input.destinationId !== branch.id &&
        list().some(b => b.active && b.id === input.destinationId), 'Choose a different active destination.');
      const key = field(input.requestId,80);
      requireValid(!db.prepare('SELECT 1 FROM transfers WHERE requestId=?').get(key), 'Already dispatched. Check transfer history.');
      requireValid(Array.isArray(input.lines) && input.lines.length && new Set(input.lines.map(l => l.productId)).size === input.lines.length, 'Select distinct products.');
      id = randomUUID();
      const products = new Map(engine.getState().products.map(p => [p.id,p]));
      lines = input.lines.map(({productId,quantity}) => {
        const p = products.get(productId);
        requireValid(p?.active && !p.archivedAt && quantity > 0 && roundKg(quantity) === quantity && quantity <= p.stockKg, 'Check quantities and available stock.');
        return { productId, quantity, name: p.name, unit: p.retailUnit };
      });
      db.prepare('INSERT INTO transfers(id,requestId,sourceId,destinationId,sentAt,sentBy) VALUES(?,?,?,?,?,?)')
        .run(id,key,branch.id,input.destinationId,now,user.id);
      inventory.addLines(id,lines);
    } else {
      id = input;
      const row = db.prepare('UPDATE transfers SET receivedAt=?,receivedBy=? WHERE id=? AND destinationId=? AND receivedAt IS NULL RETURNING id')
        .get(now,user.id,id,branch.id);
      requireValid(row,'Transfer unavailable or already received.');
      lines = linesFor(id);
    }
    for (const { productId, quantity } of lines) {
      engine.adjustStock({ productId, quantity, mode: sending ? 'deduct' : 'add', reason: 'Transfer ' + (sending ? 'out ' : 'in ') + id });
      Object.assign(engine.getState().stockMovements[0], { id: randomUUID(), transferId: id });
    }
    return id;
  }

  function checkSharedChange(kind, id, shared) {
    if (kind === 'customers') return;
    for (const b of list()) {
      if (kind === 'users') requireValid(b.managerId !== id, 'Assign another branch manager first.');
      const state = read(b,shared);
      if (kind === 'products' && !state.products.some(p => p.id === id)) continue;
      createEngine(state, {}).setArchived(kind,id,true);
    }
    if (kind === 'products') requireValid(!db.prepare('SELECT 1 FROM transfers t JOIN transfer_lines l ON t.id=l.transfer_id WHERE receivedAt IS NULL AND product_id=?').get(id), 'Receive outstanding transfers first.');
  }
  return { prepareReceipt, availableProducts:inventory.availableProducts, assignProduct:inventory.assignProduct,
    assign, consolidated:inventory.consolidated, initialize, list, read, write, save, history, transfer, checkSharedChange };
}
