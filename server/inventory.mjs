import { randomUUID } from 'node:crypto';

function check(ok, message = 'Inventory reconciliation failed.') {
  if (!ok) throw new Error(message);
}

export function units(value) {
  const n = Math.round(value * 100);
  check(Number.isSafeInteger(n) && n / 100 === value, 'Invalid stock precision or range.');
  return n;
}

export function createInventoryTables(db) {
  db.exec(`
    CREATE TABLE products(
      id TEXT PRIMARY KEY NOT NULL, body TEXT NOT NULL,
      sku TEXT GENERATED ALWAYS AS (trim(json_extract(body,'$.sku'))) STORED NOT NULL COLLATE NOCASE UNIQUE,
      barcode TEXT GENERATED ALWAYS AS (trim(json_extract(body,'$.barcode'))) STORED NOT NULL COLLATE NOCASE UNIQUE,
      CHECK(length(sku)>0 AND length(barcode)>0 AND json_extract(body,'$.id')=id)
    );
    CREATE TABLE branch_inventories(
      branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
      quantity_units INTEGER NOT NULL DEFAULT 0 CHECK(quantity_units>=0),
      reorder_point_units INTEGER NOT NULL CHECK(reorder_point_units>=0),
      warehouse_bin TEXT NOT NULL DEFAULT '', sold_today REAL NOT NULL DEFAULT 0,
      revenue_today REAL NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY(branch_id,product_id)
    ) STRICT;
    CREATE INDEX inventory_product ON branch_inventories(product_id);
    CREATE TABLE inventory_operations(
      request_id TEXT PRIMARY KEY NOT NULL, branch_id TEXT NOT NULL REFERENCES branches(id),
      actor_id TEXT NOT NULL, action TEXT NOT NULL, fingerprint TEXT NOT NULL,
      result TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE stock_movements(
      seq INTEGER PRIMARY KEY, id TEXT NOT NULL, branch_id TEXT NOT NULL REFERENCES branches(id),
      product_id TEXT NOT NULL REFERENCES products(id), quantity_delta_units INTEGER NOT NULL,
      operation_id TEXT REFERENCES inventory_operations(request_id), created_at TEXT, body TEXT NOT NULL
    );
    CREATE INDEX movement_history ON stock_movements(branch_id,product_id,seq);
    CREATE INDEX movement_branch ON stock_movements(branch_id,seq);
    CREATE TABLE legacy_history(kind TEXT NOT NULL, body TEXT NOT NULL);
    CREATE TABLE transfer_lines(
      transfer_id TEXT NOT NULL REFERENCES transfers(id), product_id TEXT NOT NULL REFERENCES products(id),
      quantity_units INTEGER NOT NULL CHECK(quantity_units>0), body TEXT NOT NULL,
      PRIMARY KEY(transfer_id,product_id)
    ) STRICT;
  `);
}

export function inventoryStore(db) {
  const insertProduct = db.prepare('INSERT INTO products(id,body) VALUES(?,?)');
  const insertBalance = db.prepare(`INSERT INTO branch_inventories
    (branch_id,product_id,quantity_units,reorder_point_units,warehouse_bin,sold_today,revenue_today)
    VALUES(?,?,?,?,?,?,?)`);
  const insertMovement = db.prepare(`INSERT INTO stock_movements
    (id,branch_id,product_id,quantity_delta_units,operation_id,created_at,body) VALUES(?,?,?,?,?,?,?)`);
  const rows = db.prepare(`SELECT p.body,i.* FROM products p JOIN branch_inventories i
    ON p.id=i.product_id WHERE i.branch_id=? ORDER BY p.rowid DESC`);
  const movements = db.prepare('SELECT body FROM stock_movements WHERE branch_id=? ORDER BY seq DESC');
  const update = db.prepare(`UPDATE branch_inventories SET quantity_units=?,reorder_point_units=?,
    warehouse_bin=?,sold_today=?,revenue_today=?,version=version+1,updated_at=CURRENT_TIMESTAMP
    WHERE branch_id=? AND product_id=? AND quantity_units=?`);

  function read(id) {
    const products = rows.all(id).map(r => ({ ...JSON.parse(r.body), stockKg:r.quantity_units/100,
      reorderPointKg:r.reorder_point_units/100, warehouseBin:r.warehouse_bin,
      soldKgToday:r.sold_today, revenueToday:r.revenue_today }));

    return {products,stockMovements:movements.all(id).map(r=>JSON.parse(r.body))};
  }

  function split(p) {
    const {stockKg,reorderPointKg,warehouseBin,soldKgToday,revenueToday,...catalog} = p;
    return {catalog,balance:[units(stockKg),units(reorderPointKg),warehouseBin ?? '',soldKgToday ?? 0,revenueToday ?? 0]};
  }

  function addCatalog(products) {
    for (const p of products.slice().reverse()) {
      check(typeof p.id === 'string' && p.id && typeof p.sku === 'string' && typeof p.barcode === 'string',
        'Missing catalog identifier.');
      insertProduct.run(p.id,JSON.stringify(p));
    }
  }

  function initialize(id, products, history) {
    for (const p of products) insertBalance.run(id,p.id,...split(p).balance);
    for (const m of history.slice().reverse()) {
      check(m.branchId === id);
      insertMovement.run(m.id,id,m.productId,units(m.quantityDelta),null,null,JSON.stringify(m));
    }
    const actual = read(id);
    const byId = new Map(actual.products.map(p=>[p.id,p]));
    check(products.length === byId.size && products.every(p=>{
      const saved = byId.get(p.id);
      return saved && saved.sku === p.sku && saved.barcode === p.barcode &&
        JSON.stringify(split(saved).balance) === JSON.stringify(split(p).balance);
    }));
    check(JSON.stringify(actual.stockMovements) === JSON.stringify(history));
  }

  // Called inside the same BEGIN IMMEDIATE as the receipt, PO, transfer and audit.
  function save(id, state, before, operation) {
    if (state.products===before.products && state.stockMovements===before.stockMovements) return;
    const original = new Map(before.products.map(p=>[p.id,p]));
    const count = state.stockMovements.length-before.stockMovements.length;
    check(count>=0);
    const added = state.stockMovements.slice(0,count);
    const running = new Map(before.products.map(p=>[p.id,units(p.stockKg)]));
    for (const p of state.products) {
      const old = original.get(p.id);
      if (p === old) continue;
      const {catalog,balance} = split(p);
      if (!old) {
        check(operation?.action === 'addProduct');
        addCatalog([catalog]);
        insertBalance.run(id,p.id,...balance);
        running.set(p.id,0);
        if (p.stockKg) added.push({productId:p.id,sku:p.sku,productName:p.name,type:'Restock',
          quantityDelta:p.stockKg,previousStock:0,newStock:p.stockKg,unit:p.retailUnit,
          actor:operation.actor,reason:'Opening balance',timestamp:operation.now});
        continue;
      }
      const prev = split(old);
      if (JSON.stringify(catalog)!==JSON.stringify(prev.catalog)) {
        check(['updateProduct','setArchived'].includes(operation?.action));
        if (old.category === 'Rice' && catalog.category !== 'Rice') {
          check(!db.prepare("SELECT 1 FROM products WHERE json_extract(body,'$.looseRiceId')=? LIMIT 1").get(p.id),
            'This rice has linked pack sizes and must stay in Rice.');
        }
        db.prepare('UPDATE products SET body=? WHERE id=?').run(JSON.stringify(catalog),p.id);
      }
      if (balance.some((v,i)=>v!==prev.balance[i])) {
        check(update.run(...balance,id,p.id,prev.balance[0]).changes === 1);
      }
    }
    for (const m of added) {
      check(operation?.key && running.get(m.productId) === units(m.previousStock));
      const next = units(m.previousStock)+units(m.quantityDelta);
      check(next>=0 && next===units(m.newStock));
      running.set(m.productId,next);
      Object.assign(m,{id:randomUUID(),branchId:id,createdAt:operation.now,
        operation:operation.action,referenceId:operation.referenceId});
      insertMovement.run(m.id,id,m.productId,units(m.quantityDelta),operation.key,operation.now,JSON.stringify(m));
    }
    check(state.products.length===running.size && state.products.every(p=>running.get(p.id)===units(p.stockKg)));
  }

  // A missing balance means this branch does not carry the SKU.
  function availableProducts(id) {
    return db.prepare(`SELECT p.body FROM products p WHERE NOT EXISTS
      (SELECT 1 FROM branch_inventories i WHERE i.branch_id=? AND i.product_id=p.id)
      ORDER BY p.sku`).all(id).map(r => JSON.parse(r.body))
      .filter(p => p.active && !p.archivedAt)
      .map(({id,sku,name,barcode,packSize}) => ({id,sku,name,barcode,packSize}));
  }

  function assignProduct(id, productId, threshold, receiving = false) {
    const row = db.prepare('SELECT body FROM products WHERE id=?').get(productId);
    const product = row && JSON.parse(row.body);
    check(product && !product.archivedAt && (receiving || product.active), 'Product unavailable.');
    check(!db.prepare('SELECT 1 FROM branch_inventories WHERE branch_id=? AND product_id=?').get(id,productId),
      'Product already assigned to this branch.');
    insertBalance.run(id,productId,0,units(threshold),'',0,0);
  }

  function addLines(id, lines) {
    const insert = db.prepare('INSERT INTO transfer_lines VALUES(?,?,?,?)');
    for (const l of lines) insert.run(id,l.productId,units(l.quantity),JSON.stringify(l));
  }

  function consolidated() {
    const balances = db.prepare('SELECT * FROM branch_inventories').all();
    const transit = new Map(db.prepare(`SELECT product_id,sum(quantity_units) total FROM transfer_lines
      JOIN transfers ON transfers.id=transfer_id WHERE receivedAt IS NULL GROUP BY product_id`).all()
      .map(r=>[r.product_id,r.total]));
    const groups = Map.groupBy(balances,b=>b.product_id);
    return db.prepare('SELECT id,body FROM products ORDER BY sku').all().map(({id,body})=>{
      const {name,sku,retailUnit,archivedAt,active} = JSON.parse(body);
      const stock = groups.get(id) ?? [];
      return {id,name,sku,unit:retailUnit,inactive:!active || !!archivedAt,
        total:stock.reduce((sum,r)=>sum+r.quantity_units,0)/100,inTransit:(transit.get(id)??0)/100,
        balances:Object.fromEntries(stock.map(r=>[r.branch_id,{quantity:r.quantity_units/100,threshold:r.reorder_point_units/100}]))};
    });
  }
  return {availableProducts,assignProduct,read,save,initialize,addCatalog,addLines,consolidated,split};
}
