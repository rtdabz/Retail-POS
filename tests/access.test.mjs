import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { installerName } from '../server/installer.mjs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { createApi } from '../server/api.mjs';
import { POS_SEED_STATE } from '../src/data/posSeedData.ts';
import { PRIMARY_NAV, canAccessNav } from '../src/services/authService.ts';

test('primary menus and nested pages respect the role', () => {
  assert.equal(PRIMARY_NAV.Owner.length, 8);
  for (const page of [...PRIMARY_NAV.Cashier,'branches','reports','users']) assert.ok(canAccessNav('Branch Manager',page));
  for (const page of ['settings','products','purchases']) assert.ok(!canAccessNav('Branch Manager',page));
  assert.deepEqual(PRIMARY_NAV.Cashier, ['pos','sales-history','customers','inventory']);
  for (const page of ['users','products','add-product','suppliers','settings','reports','overview','ai-assistant']) {
    assert.equal(canAccessNav('Cashier', page), false);
    assert.equal(canAccessNav('Owner', page), true);
  }
});

export async function fixture(t, options = {}) {
  const dir = mkdtempSync(join(tmpdir(),'retail-test-'));
  const api = createApi(dir, dir, {network:{port:0,host:'127.0.0.1'}, ...options});
  const http = createServer(api.middleware);
  await new Promise(resolve => http.listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:' + http.address().port;
  t.after(() => { http.close(); api.close(); rmSync(dir,{recursive:true}); });
  function client() {
    let cookie = '', binding, version;
    return async (action, args = [], approval, expected = 200, requestBinding = binding, requestId = randomUUID()) => {
      const res = await fetch(origin+'/api/pos', {method:'POST',headers:{
        'Content-Type':'application/json',origin,cookie
      },body:JSON.stringify({action,args,approval,binding:requestBinding,version,requestId})});
      if (action === 'downloadInstaller' && res.ok) return res;
      const data = await res.json();
      assert.ok([expected].flat().includes(res.status), action+' returned '+res.status+' '+(data.error || ''));
      if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0];
      if (res.ok && (data.session || action === 'logout' || action === 'status')) {
        binding = data.session?.binding; version = data.version;
      }
      return data;
    };
  }
  return { client, dir, issueOwnerLink: api.issueOwnerLink };
}

const owner = {name:'Owner',email:'owner@example.test',password:randomUUID(),pin:'341287'};
const staff = {name:'Cashier',email:'cashier@example.test',role:'Cashier',assignedRegister:'Counter A'};
const password = randomUUID();

test('paired cashier uses one shared branch, survives restart and loses access on revocation', async t => {
  const host = await fixture(t);
  let connection;
  const remote = await fixture(t,{saveConnection: value => { connection = value; }});
  const admin = host.client(), clerk = remote.client();
  const {session} = await admin('setup',[{...owner,setupToken:host.issueOwnerLink(),legacy:POS_SEED_STATE}]);
  const {result:north} = await admin('saveBranch',[{name:'North',code:'N01',address:'North Road',contact:'5551234',active:true,managerId:session.userId,employeeIds:[]}]);
  await admin('addStaffUser',[{...staff,branchIds:['main',north]},password]);
  await admin('addStaffUser',[{...staff,email:'north@example.test',branchIds:[north]},password]);
  const input = {name:'Counter',address:'127.0.0.1',branchId:'main'};
  await admin('inviteDevice',[input],undefined,400);
  await admin('setSharing',[true]);
  const expired = await admin('inviteDevice',[input]);
  const database = new DatabaseSync(join(host.dir,'store.sqlite'));
  database.exec('UPDATE register_devices SET expires=0');
  database.close();
  await clerk('pairDevice',[expired.result.code],undefined,403);
  const {result:{code,devices}} = await admin('inviteDevice',[input]);
  const parts = code.split(':');
  parts[3] = 'x'.repeat(43);
  await clerk('pairDevice',[parts.join(':')],undefined,400);
  await clerk('pairDevice',[code]);
  assert.ok(connection.key);
  const replay = await fixture(t,{saveConnection:()=>assert.fail('reused invite')});
  await replay.client()('pairDevice',[code],undefined,403);
  await clerk('setup',[owner],undefined,403);
  await clerk('login',[owner],undefined,403);
  await clerk('login',[{email:'north@example.test',password}],undefined,403);
  const {state} = await clerk('login',[{email:staff.email,password}]);
  assert.deepEqual(state.branchOptions.map(b=>b.id),['main']);
  await clerk('switchBranch',[north],undefined,403);
  await clerk('listDevices',[],undefined,403);
  await clerk('setSharing',[false],undefined,403);
  await clerk('downloadInstaller',[],undefined,403);
  const product = state.products[0];
  await clerk('openShift',[100]);
  const {result:sale} = await clerk('completeSale',[{paymentMethod:'Cash',amountTendered:100,
    expectedTotal:product.retailPrice, customerId:'cust-walkin',
    items:[{productId:product.id,quantity:1,sellingType:'Retail'}]}]);
  const updated = (await admin('status')).state;
  assert.ok(updated.transactions.some(t=>t.id===sale.id));
  assert.equal(updated.products.find(p=>p.id===product.id).stockKg, product.stockKg-1);
  await clerk('addCustomer',[{name:'Shared client',phone:'123456789',email:'',address:'',type:'Walk-in',creditLimit:0}]);
  assert.ok((await admin('status')).state.customers.some(c=>c.name==='Shared client'));
  const restarted = (await fixture(t,{connection})).client();
  await restarted('login',[{email:staff.email,password}]);
  const restored = join(host.dir,'recovered');
  execFileSync(process.execPath,['server/recover.mjs',join(host.dir,'store.sqlite'),restored],{stdio:'pipe'});
  const copy = new DatabaseSync(join(restored,'store.sqlite'), {readOnly:true});
  assert.equal(copy.prepare("SELECT count(*) n FROM sqlite_master WHERE name IN ('register_devices','register_sharing')").get().n,0);
  assert.equal(copy.prepare('SELECT count(*) n FROM branches').get().n,2);
  copy.close();
  await admin('revokeDevice',[{id:devices[0].id}]);
  await restarted('status',[],undefined,410);
  await clerk('status',[],undefined,410);
  await admin('setSharing',[false]);
  await clerk('status',[],undefined,503);
});

test('installer download requires the active owner binding and streams only the release', async t => {
  const {client,dir,issueOwnerLink} = await fixture(t);
  const admin = client();
  await admin('downloadInstaller', [], undefined, 401);
  await admin('setup', [{...owner,setupToken:issueOwnerLink()}]);
  await admin('downloadInstaller', [], undefined, 404);
  writeFileSync(join(dir, installerName), 'fixture installer');
  await admin('downloadInstaller', [], undefined, 401, 'stale');
  for (const role of ['Cashier', 'Branch Manager']) {
    const email = role.replace(' ', '') + '@example.test';
    await admin('addStaffUser', [{...staff,email,role,branchIds:['main']},password]);
    const operator = client();
    await operator('login', [{email,password}]);
    await operator('downloadInstaller', [], undefined, 403);
  }
  const file = await admin('downloadInstaller', ['store.sqlite']);
  assert.equal(file.headers.get('cache-control'), 'no-store');
  assert.equal(file.headers.get('content-disposition'), 'attachment; filename="' + installerName + '"');
  assert.equal(await file.text(), 'fixture installer');
  await admin('logout');
  await admin('downloadInstaller', [], undefined, 401);
});

test('branch access, stock dispatch, receipt, historical sales and deactivation', async t => {
  const {client,issueOwnerLink} = await fixture(t);
  const admin = client(), clerk = client();
  const legacy = {...POS_SEED_STATE, transactions: [], purchaseOrders: []};
  const { session } = await admin('setup',[{...owner,setupToken:issueOwnerLink(),legacy}]);
  const {result: cashier} = await admin('addStaffUser',[staff,password]);
  const profile = { name:'North', code:'n01', address:'North Road', contact:'5551234',
    active:true, managerId:session.userId, employeeIds:[] };
  const {result:id} = await admin('saveBranch',[profile]);
  await admin('saveBranch',[{...profile,code:'N01'}],undefined,400);
  const access = await clerk('login',[{email:staff.email,password}]);
  assert.deepEqual(access.state.branchOptions.map(b => b.id),['main']);
  assert.equal(access.state.branches,undefined);
  await clerk('switchBranch',[id],undefined,403);
  await clerk('getConsolidatedInventory',[],undefined,403);
  await clerk('legacyHistory',[],undefined,403);
  await clerk('availableProducts',[],undefined,403);
  await clerk('assignProduct',[legacy.products[0].id],undefined,403);
  await clerk('saveBranch',[profile],undefined,403);
  await clerk('sendTransfer',[{}],undefined,403);
  const product = legacy.products.find(p => p.active && p.stockKg > 3);
  const stock = data => data.state.products.find(p => p.id === product.id).stockKg;
  const line = { productId:product.id, quantity:2 };
  const input = { requestId:randomUUID(), sourceId:'main', destinationId:id, lines:[line] };
  await admin('sendTransfer',[{...input,lines:[line,line]}],undefined,400);
  await admin('sendTransfer',[{...input,lines:[{...line,quantity:product.stockKg+1}]}],undefined,400);
  const sent = await admin('sendTransfer',[input]);
  assert.equal(stock(sent),product.stockKg-2);
  await admin('sendTransfer',[input],undefined,400);
  await admin('receiveTransfer',[sent.result],undefined,400);
  await admin('setArchived',['products',product.id,true],undefined,400);
  await admin('saveBranch',[{...profile,id,active:false}],undefined,400);
  const order = {supplierId: legacy.suppliers[0].id, expectedDate:'2026-12-19',
    lines:[{productId:product.id,orderedQty:1,unitCost:30}]};
  const {result:po} = await admin('createPurchaseOrder',[order]);
  assert.equal(po.branchId,'main');
  const north = await admin('switchBranch',[id]);
  await admin('openShift',[0],undefined,401,session.binding);
  await admin('receivePurchaseOrder',[po.id],undefined,400);
  assert.deepEqual(north.state.purchaseOrders,[]);
  assert.deepEqual(north.state.products,[]);
  assert.equal(north.state.stockMovements.length,0);
  assert.equal(north.state.customers.length,1);
  assert.equal(north.state.transfers[0].status,'In transit');
  const received = await admin('receiveTransfer',[sent.result]);
  assert.equal(stock(received),2);
  assert.equal(received.state.products.length,1);
  assert.equal(received.state.stockMovements[0].branchId,id);
  assert.equal(received.state.transfers[0].status,'Received');
  await admin('receiveTransfer',[sent.result],undefined,400);
  const {result:sale} = await admin('completeSale',[{customerId:'cust-walkin',paymentMethod:'Cash',
    items:[{...line,quantity:1,sellingType:'Retail'}],amountTendered:10000,expectedTotal:product.retailPrice}]);
  assert.equal(sale.branchId,id);
  const assigned = {...profile,id,employeeIds:[cashier.id]};
  await admin('saveBranch',[assigned]);
  await clerk('status');
  const switched = await clerk('switchBranch',[id]);
  assert.equal(stock(switched),1);
  assert.deepEqual(switched.state.transactions,[]);
  await clerk('openShift',[0]);
  await admin('status');
  await admin('saveBranch',[{...profile,id}],undefined,400);
  await clerk('closeShift',[0]);
  await admin('status');
  await admin('saveBranch',[{...profile,id}]);
  await clerk('openShift',[0],undefined,401);
  const main = await admin('switchBranch',['main']);
  assert.equal(stock(main),product.stockKg-2);
  assert.deepEqual(main.state.transactions,[]);
  assert.equal(main.state.purchaseOrders[0].status,'Pending');
  await admin('refundTransaction',[sale.id],undefined,403);
  await admin('saveBranch',[{...profile,id,name:'Renamed',active:false}]);
  const history = await admin('switchBranch',[id]);
  assert.equal(history.state.transactions[0].branchName,'North');
  assert.equal(history.state.settings.branchName,'Renamed');
  const {periodSales} = await import('../src/services/salesMetrics.ts');
  assert.equal(periodSales(history.state,'today',new Date(sale.soldAt)).completed.length,1);
  await admin('refundTransaction',[sale.id],undefined,403);
  await admin('saveBranch',[{...profile,id}]);
  assert.equal(stock(await admin('refundTransaction',[sale.id])),2);
});

test('upgrading a single-store SQLite file preserves records across restarts', t => {
  const dir = mkdtempSync(join(tmpdir(),'retail-upgrade-'));
  t.after(() => rmSync(dir,{recursive:true}));
  const file = join(dir,'store.sqlite');
  const db = new DatabaseSync(file);
  db.exec('CREATE TABLE store(id INTEGER PRIMARY KEY,version INTEGER,body TEXT); CREATE TABLE audit(at TEXT,actor TEXT,action TEXT,detail TEXT)');
  const state = {...POS_SEED_STATE,users:[{id:'owner',role:'Owner'},{id:'c',role:'Cashier'}],shifts:[]};
  db.prepare('INSERT INTO store VALUES(1,12,?)').run(JSON.stringify(state));
  db.close();
  createApi(dir).close();
  createApi(dir).close();
  const upgraded = new DatabaseSync(file,{readOnly:true});
  try {
    const [branch] = upgraded.prepare('SELECT * FROM branches').all();
    assert.deepEqual(JSON.parse(branch.employeeIds),['c']);
    const data = JSON.parse(branch.body);
    assert.equal(upgraded.prepare('SELECT version FROM store').get().version,13);
    assert.equal(data.stock,undefined);
    for (const p of state.products) {
      assert.equal(upgraded.prepare('SELECT quantity_units FROM branch_inventories WHERE product_id=?').get(p.id).quantity_units,p.stockKg*100);
    }
    for (const key of ['transactions','purchaseOrders','stockMovements']) {
      assert.deepEqual(upgraded.prepare('SELECT body FROM legacy_history WHERE kind=?').all(key).map(r=>JSON.parse(r.body)),state[key]);
    }
  } finally { upgraded.close(); }
});

test('owner archive preserves history, protects open work and revokes cashier access', async t => {
  const {client, issueOwnerLink} = await fixture(t);
  const admin = client(), clerk = client();
  const legacy = {...POS_SEED_STATE, purchaseOrders: [], transactions: []};
  const {session} = await admin('setup', [{...owner, setupToken: issueOwnerLink(), legacy}]);
  const {result: user} = await admin('addStaffUser', [staff, password]);
  const {result: customer} = await admin('addCustomer', [{
    name: 'Archived buyer', phone: '123', email: '', address: '', type: 'Wholesale', creditLimit: 0,
  }]);
  const product = legacy.products.find(p => p.active && p.stockKg > 1);
  const supplier = legacy.suppliers[0];
  const sale = {customerId: customer.id, items: [{productId: product.id, sellingType: 'Retail', quantity: 1}],
    paymentMethod: 'Cash', amountTendered: 10000, expectedTotal: product.retailPrice};
  const {result: receipt} = await admin('completeSale', [sale]);
  const order = {supplierId: supplier.id, expectedDate: '2026-12-15',
    lines: [{productId: product.id, orderedQty: 2, unitCost: 10}]};
  const {result: po} = await admin('createPurchaseOrder', [order]);
  const archive = (kind, id, flag = true, status = 200) =>
    admin('setArchived', [kind, id, flag], undefined, status);
  await archive('users', session.userId, true, 400);
  await archive('customers', 'cust-walkin', true, 400);
  await archive('products', product.id, true, 400);
  await archive('suppliers', supplier.id, true, 400);
  await admin('receivePurchaseOrder', [po.id, [2], [0]]);
  await archive('suppliers', supplier.id);
  await admin('createPurchaseOrder', [order], undefined, 400);
  await archive('products', product.id);
  await admin('completeSale', [sale], undefined, 400);
  await admin('updateProduct', [product.id, {active: true}], undefined, 400);
  const {state} = await archive('customers', customer.id);
  assert.equal(state.transactions[0].id, receipt.id);
  assert.equal(state.purchaseOrders[0].status, 'Received');
  assert.ok(state.audit.some(a => a.detail.includes('Archived') && a.detail.includes(customer.id)));
  const {state: limited} = await clerk('login', [{email: staff.email, password}]);
  assert.ok(!limited.products.some(p => p.id === product.id));
  assert.ok(!limited.customers.some(c => c.id === customer.id));
  await clerk('setArchived', ['products', product.id, false], undefined, 403);
  await clerk('openShift', [0]);
  await admin('status');
  await archive('users', user.id, true, 400);
  await clerk('closeShift', [0]);
  await admin('status');
  await archive('users', user.id);
  await clerk('openShift', [0], undefined, 401);
  await admin('updateStaffUser', [user.id, {status: 'Active'}], undefined, 400);
  const restored = await archive('users', user.id, false);
  assert.equal(restored.state.users.find(u => u.id === user.id).status, 'Inactive');
  await clerk('login', [{email: staff.email, password}], undefined, 403);
  await archive('suppliers', supplier.id, false);
  await archive('products', product.id, false);
  await admin('completeSale', [sale], undefined, 400);
  await archive('customers', customer.id, false);
  const result = await admin('completeSale', [sale]);
  assert.equal(result.state.transactions.length, 2);
  assert.ok(result.state.transactions.some(tx => tx.id === receipt.id));
});

test('first run, protected Owner, invalid logins, revocation and backups', async t => {
  const {client,dir,issueOwnerLink}=await fixture(t);
  const admin=client(), cashier=client();
  assert.equal((await admin('status')).setup,true);
  await cashier('login',[owner],undefined,403);
  await cashier('setup',[owner],undefined,403);
  await cashier('addStaffUser',[staff,password],undefined,401);
  const staleToken = issueOwnerLink();
  const setupToken = issueOwnerLink();
  await cashier('setup',[{...owner, setupToken: staleToken}],undefined,403);
  const setup=await admin('setup',[{...owner, setupToken}]);
  assert.throws(issueOwnerLink, /already exists/);
  assert.equal(setup.state.users.length,1);
  assert.equal(setup.state.transactions.length,0);
  assert.equal(setup.state.products.length,0);
  await cashier('setup',[owner],undefined,409);
  await admin('updateStaffUser',[setup.session.userId,{status:'Inactive'}],undefined,400);
  const {result}=await admin('addStaffUser',[staff,password]);
  await admin('addStaffUser',[staff,password],undefined,400);
  await cashier('login',[{email:staff.email,password:'wrong'}],undefined,403);
  await cashier('login',[{email:staff.email,password}]);
  const replacement = randomUUID();
  await admin('resetCashierPassword',[result.id,replacement]);
  await cashier('openShift',[100],undefined,401);
  await cashier('login',[{email:staff.email,password:replacement}]);
  await admin('updateStaffUser',[result.id,{status:'Inactive'}]);
  await cashier('openShift',[100],undefined,401);
  await cashier('login',[{email:staff.email,password}],undefined,403);
  await admin('backup');
  const snapshot = readdirSync(dir).find(name => /^backup-[0-9]{13}\.sqlite$/.test(name));
  const target = join(dir,'restored');
  execFileSync(process.execPath,['server/recover.mjs',join(dir,snapshot),target],{stdio:'pipe'});
  const recovered = new DatabaseSync(join(target,'store.sqlite'),{readOnly:true});
  assert.equal(JSON.parse(recovered.prepare('SELECT body FROM store').get().body).users.length,2);
  recovered.close();
  assert.ok(readdirSync(dir).filter(f=>f.startsWith('backup-')).length>=2);
});

test('migration, restricted actions, receipt ownership, credit, discounts, shifts and stale writes', async t => {
  const {client,issueOwnerLink}=await fixture(t);
  const admin=client(), cashier=client();
  await admin('setup',[{...owner,setupToken:issueOwnerLink(),legacy:POS_SEED_STATE}]);
  await admin('addStaffUser',[staff,password]);
  const {state,session}=await cashier('login',[{email:staff.email,password}]);
  assert.equal(state.transactions.length,0);
  assert.equal(state.users.length,0);
  assert.equal(state.suppliers.length,0);
  for(const action of ['adjustStock','repackRice','updateProduct','addStaffUser','updateSettings','updateCredit','backup']) {
    await cashier(action,[],undefined,403);
  }
  await cashier('refundTransaction',[POS_SEED_STATE.transactions[0].id],owner.pin,403);
  await cashier('openShift',[100]);
  await admin('backup',[],undefined,409);
  const product=state.products[0];
  const sale={paymentMethod:'Cash',amountTendered:100,expectedTotal:product.retailPrice,
    customerId:'cust-walkin',cashierName:'Fake',items:[{productId:product.id,quantity:1,sellingType:'Retail'}]};
  const {result:receipt}=await cashier('completeSale',[sale]);
  assert.equal(receipt.cashierId,session.userId);
  assert.equal(receipt.cashier,staff.name);
  await cashier('refundTransaction',[receipt.id],'123456',403);
  await cashier('refundTransaction',[receipt.id],owner.pin);
  const discounted={...sale,discountAmount:0.1,expectedTotal:Number((sale.expectedTotal-0.1).toFixed(2))};
  await cashier('completeSale',[discounted],undefined,403);
  await cashier('completeSale',[discounted],owner.pin);
  const customer=state.customers.find(c=>c.type!=='Walk-in' && c.creditLimit>c.creditBalance+sale.expectedTotal);
  const credit={...sale,paymentMethod:'Credit Terms',customerId:customer.id};
  await cashier('completeSale',[credit],undefined,403);
  const pending=await cashier('completeSale',[credit],owner.pin);
  await admin('status');
  await admin('setArchived', ['customers', customer.id, true], undefined, 400);
  await cashier('settleTransactionCredit',[pending.result.id],undefined,403);
  await cashier('settleTransactionCredit',[pending.result.id],owner.pin);
  const closed=await cashier('closeShift',[100+discounted.expectedTotal]);
  assert.equal(closed.state.shifts[0].variance,0);
  const refreshed=await admin('status');
  assert.ok(refreshed.state.audit.some(a=>a.detail.includes('Approved by')));
  assert.equal(refreshed.state.transactions.length,3);
  assert.equal((await admin('legacyHistory')).result.filter(r=>r.kind==='transactions').length,POS_SEED_STATE.transactions.length);
});

test('new staff share the selected branch register across successive shifts', async t => {
  const {client, issueOwnerLink} = await fixture(t);
  const admin = client(), first = client(), second = client();
  const {session} = await admin('setup', [{...owner, setupToken:issueOwnerLink()}]);
  const profile = {name:'North', code:'N01', address:'North Road', contact:'5551234',
    active:true, managerId:session.userId, employeeIds:[]};
  const {result:branchId} = await admin('saveBranch', [profile]);
  const cashier = {name:'Morning', email:staff.email, role:'Cashier', branchId};
  await admin('addStaffUser', [{...cashier, branchId:'missing'}, password], undefined, 400);
  await admin('addStaffUser', [{...cashier, replaceManagerId:session.userId}, password], undefined, 400);
  const created = await admin('addStaffUser', [cashier, password]);
  assert.equal(created.state.branchId, 'main');
  assert.equal(created.state.branches.find(b => b.id === branchId).managerId, session.userId);
  const next = {...cashier, name:'Evening', email:'evening@example.test'};
  await admin('addStaffUser', [{...next, replaceManagerId:session.userId}, password], undefined, 400);
  await admin('addStaffUser', [next, password]);
  const login = await first('login', [{email:cashier.email, password}]);
  assert.deepEqual(login.state.branchOptions.map(b => b.id), [branchId]);
  assert.equal(login.session.role, 'Cashier');
  assert.equal(login.session.assignedRegister, profile.code);
  await first('openShift', [0]);
  await second('login', [{email:next.email, password}]);
  await second('openShift', [0], undefined, 400);
  await admin('status');
  await admin('switchBranch', [branchId]);
  await admin('updateSettings', [{registerId:'Other'}], undefined, 400);
  await first('status');
  await first('closeShift', [0]);
  await second('status');
  await second('openShift', [0]);
})

test('branch inventory isolates sales, receiving, counts, voids and idempotent retries', async t => {
  const {client,issueOwnerLink,dir} = await fixture(t);
  const admin = client();
  const legacy = {...POS_SEED_STATE,transactions:[],purchaseOrders:[],stockMovements:[]};
  const {session} = await admin('setup',[{...owner,setupToken:issueOwnerLink(),legacy}]);
  const {result:north} = await admin('saveBranch',[{name:'North',code:'N',address:'Road',contact:'123',
    active:true,managerId:session.userId,employeeIds:[]}]);
  const p = legacy.products[0];
  const quantity = res=>res.state.products.find(x=>x.id===p.id).stockKg;
  const sale = {customerId:'cust-walkin',paymentMethod:'Cash',amountTendered:10000,expectedTotal:p.retailPrice,
    items:[{productId:p.id,sellingType:'Retail',quantity:1}]};
  const key = randomUUID();
  const sell = ()=>admin('completeSale',[sale],undefined,200,undefined,key);
  const receipt = await sell();
  assert.equal(quantity(receipt),p.stockKg-1);
  const replay = await sell();
  assert.deepEqual(replay.result,receipt.result);
  assert.equal(replay.state.transactions.length,1);
  assert.equal(replay.version,receipt.version);
  await admin('completeSale',[{...sale,amountTendered:999}],undefined,409,undefined,key);
  assert.deepEqual((await admin('switchBranch',[north])).state.products,[]);
  assert.equal((await admin('getConsolidatedInventory')).result.find(r=>r.id===p.id).balances[north],undefined);
  await admin('adjustStock',[{productId:p.id,mode:'add',quantity:2,reason:'Not assigned'}],undefined,400);
  assert.ok((await admin('availableProducts')).result.some(x=>x.id===p.id));
  const assignment = randomUUID();
  const assign = () => admin('assignProduct',[p.id],undefined,200,undefined,assignment);
  assert.equal(quantity(await assign()),0);
  assert.equal((await assign()).state.products.length,1);
  await admin('assignProduct',[p.id],undefined,400);
  assert.ok(!(await admin('availableProducts')).result.some(x=>x.id===p.id));
  await admin('voidTransaction',[receipt.result.id],undefined,403);
  const {result:po} = await admin('createPurchaseOrder',[{supplierId:legacy.suppliers[0].id,
    expectedDate:'2026-12-15',lines:[{productId:p.id,orderedQty:3,unitCost:100}]}]);
  const delivery = randomUUID();
  const receive = ()=>admin('receivePurchaseOrder',[po.id,[1],[0]],undefined,200,undefined,delivery);
  assert.equal(quantity(await receive()),p.sackWeightKg);
  assert.equal(quantity(await receive()),p.sackWeightKg);
  const count = await admin('adjustStock',[{mode:'set',quantity:5,expectedStock:p.sackWeightKg,
    productId:p.id,reason:'Physical count'}]);
  assert.equal(quantity(count),5);
  assert.equal(quantity(await admin('switchBranch',['main'])),p.stockKg-1);
  const restored = await admin('voidTransaction',[receipt.result.id]);
  assert.equal(quantity(restored),p.stockKg);
  assert.equal(restored.state.transactions[0].voided,true);
  await admin('refundTransaction',[receipt.result.id],undefined,400);
  await admin('voidTransaction',[receipt.result.id],undefined,400);
  const report = async ()=> (await admin('getConsolidatedInventory')).result.find(r=>r.id===p.id);
  assert.equal((await report()).total,p.stockKg+5);
  const transfer = await admin('sendTransfer',[{sourceId:'main',destinationId:north,requestId:randomUUID(),
    lines:[{productId:p.id,quantity:2}]}]);
  assert.equal((await report()).inTransit,2);
  assert.equal((await report()).total,p.stockKg+3);
  await admin('switchBranch',[north]);
  assert.equal(quantity(await admin('receiveTransfer',[transfer.result])),7);
  assert.equal((await report()).total,p.stockKg+5);
  assert.equal((await report()).inTransit,0);
  const added = await admin('addProduct',[{...p,sku:'NEW',barcode:'00123',stockKg:3}]);
  const id = added.result.id;
  await admin('addProduct',[{...p,sku:'OTHER',barcode:'00123'}],undefined,400);
  await admin('updateProduct',[id,{reorderPointKg:3,warehouseBin:'North shelf'}]);
  const main = await admin('switchBranch',['main']);
  assert.ok(!main.state.products.some(x=>x.id===id));
  assert.ok((await admin('availableProducts')).result.some(x=>x.id===id && x.barcode==='00123'));
  const db = new DatabaseSync(join(dir,'store.sqlite'),{readOnly:true});
  try {
    assert.equal(db.prepare('SELECT count(*) n FROM stock_movements WHERE operation_id=?').get(key).n,1);
    assert.equal(db.prepare('SELECT count(*) n FROM products WHERE id=?').get(id).n,1);
    assert.equal(db.prepare('SELECT count(*) n FROM branch_inventories WHERE product_id=?').get(id).n,1);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  } finally { db.close(); }
});

test('two sessions competing for the final unit cannot oversell or partially commit', async t=>{
  const {client,issueOwnerLink} = await fixture(t);
  const a=client(), b=client();
  const {state}=await a('setup',[{...owner,setupToken:issueOwnerLink(),legacy:POS_SEED_STATE}]);
  const p=state.products[0];
  await a('adjustStock',[{productId:p.id,mode:'set',quantity:1,reason:'Final unit'}]);
  await b('login',[owner]);
  const sale={paymentMethod:'Cash',amountTendered:1000,expectedTotal:p.retailPrice,customerId:'cust-walkin',
    items:[{productId:p.id,sellingType:'Retail',quantity:1}]};
  const results=await Promise.all([a('completeSale',[sale],undefined,[200,409]),b('completeSale',[sale],undefined,[200,409])]);
  assert.equal(results.filter(x=>x.result).length,1);
  const current=await a('status');
  assert.equal(current.state.products[0].stockKg,0);
  assert.equal(current.state.transactions.length,1);
  await a('completeSale',[sale],undefined,400);
  assert.equal((await a('status')).state.stockMovements.length,2);
});

test('version one preserves distinct nonzero balances and transfer history on restart', t=>{
  const dir=mkdtempSync(join(tmpdir(),'retail-v1-'));
  t.after(()=>rmSync(dir,{recursive:true}));
  const file=join(dir,'store.sqlite');
  const db=new DatabaseSync(file);
  db.exec(`CREATE TABLE store(id INTEGER PRIMARY KEY,version INTEGER,body TEXT);
    CREATE TABLE branches(id TEXT PRIMARY KEY,code TEXT,name TEXT,address TEXT,contact TEXT,active INTEGER,
      managerId TEXT,employeeIds TEXT,createdAt TEXT,body TEXT);
    CREATE TABLE transfers(id TEXT PRIMARY KEY,lines TEXT,receivedAt TEXT);
    CREATE TABLE audit(at TEXT,actor TEXT,action TEXT,detail TEXT,branchId TEXT);
    PRAGMA user_version=1`);
  const {stockKg,reorderPointKg,warehouseBin,soldKgToday,revenueToday,...catalog}=POS_SEED_STATE.products[0];
  db.prepare('INSERT INTO store VALUES(1,10,?)').run(JSON.stringify({products:[catalog],users:[],suppliers:[],storeName:'Shop'}));
  for(const [id,quantity] of [['main',12.25],['north',7.5]]) {
    db.prepare("INSERT INTO branches VALUES(?,?,?,'','',1,'owner','[]','',?)").run(id,id,id,JSON.stringify({
      settings:POS_SEED_STATE.settings,stock:[{id:catalog.id,stockKg:quantity,reorderPointKg:2,warehouseBin:id}],
      stockMovements:[{...POS_SEED_STATE.stockMovements[0],branchId:id,productId:catalog.id}],
      transactions:[{id:'receipt-'+id,branchId:id}],purchaseOrders:[],shifts:[]
    }));
  }
  db.prepare("INSERT INTO transfers VALUES('transfer',?,NULL)").run(JSON.stringify([{productId:catalog.id,quantity:1}]));
  db.close();
  createApi(dir).close();
  createApi(dir).close();
  const saved=new DatabaseSync(file,{readOnly:true});
  try {
    assert.equal(saved.prepare('PRAGMA user_version').get().user_version,2);
    assert.deepEqual(saved.prepare('SELECT * FROM branch_inventories ORDER BY branch_id').all()
      .map(r=>[r.branch_id,r.quantity_units,r.warehouse_bin]),[['main',1225,'main'],['north',750,'north']]);
    assert.equal(saved.prepare('SELECT count(*) n FROM stock_movements').get().n,2);
    assert.equal(saved.prepare('SELECT quantity_units FROM transfer_lines').get().quantity_units,100);
    assert.equal(saved.prepare('SELECT version FROM store').get().version,11);
    assert.equal(readdirSync(dir).filter(n=>n.startsWith('backup-before-inventory')).length,1);
  } finally {saved.close();}
});

test('invalid legacy precision aborts migration and keeps original data',t=>{
  const dir=mkdtempSync(join(tmpdir(),'retail-invalid-'));
  t.after(()=>rmSync(dir,{recursive:true}));
  const file=join(dir,'store.sqlite');
  const db=new DatabaseSync(file);
  db.exec('CREATE TABLE store(id INTEGER PRIMARY KEY,version INTEGER,body TEXT); CREATE TABLE audit(at TEXT,actor TEXT,action TEXT,detail TEXT)');
  const body=JSON.stringify({...POS_SEED_STATE,products:[{...POS_SEED_STATE.products[0],stockKg:1.001}],users:[{role:'Owner',id:'o'}]});
  db.prepare('INSERT INTO store VALUES(1,3,?)').run(body);
  db.close();
  assert.throws(()=>createApi(dir),/precision/);
  const saved=new DatabaseSync(file,{readOnly:true});
  try {
    assert.equal(saved.prepare('PRAGMA user_version').get().user_version,0);
    assert.equal(saved.prepare('SELECT body FROM store').get().body,body);
    assert.equal(saved.prepare("SELECT name FROM sqlite_master WHERE name='branch_inventories'").get(),undefined);
  } finally {saved.close();}
});

test('partial return keeps original lines, prorates the discount and only voids the remainder', async t=>{
  const {client,issueOwnerLink}=await fixture(t);
  const admin=client();
  const {state}=await admin('setup',[{...owner,setupToken:issueOwnerLink(),legacy:POS_SEED_STATE}]);
  const p=state.products[0];
  const amount=3*p.retailPrice-1;
  await admin('openShift',[100]);
  const {result:sale}=await admin('completeSale',[{customerId:'cust-walkin',paymentMethod:'Cash',amountTendered:1000,
    expectedTotal:amount,discountAmount:1,items:[{productId:p.id,quantity:3,sellingType:'Retail'}]}]);
  const key=randomUUID();
  const post=()=>admin('returnSaleItems',[sale.id,[1],0],undefined,200,undefined,key);
  const partial=await post();
  assert.equal((await post()).version,partial.version);
  assert.equal(partial.state.products[0].stockKg,p.stockKg-2);
  assert.deepEqual(partial.state.transactions[0].lines,sale.lines);
  assert.equal(partial.state.shifts[0].cash,Number((amount*2/3).toFixed(2)));
  const {periodSales}=await import('../src/services/salesMetrics.ts');
  const sales=periodSales(partial.state,'today',new Date(sale.soldAt));
  assert.equal(sales.completed[0].amount,partial.state.shifts[0].cash);
  assert.equal(sales.byProduct.get(p.id).kg,2);
  await admin('returnSaleItems',[sale.id,[1],0],undefined,400);
  await admin('returnSaleItems',[sale.id,[3],1],undefined,400);
  const end=await admin('voidTransaction',[sale.id]);
  assert.equal(end.state.products[0].stockKg,p.stockKg);
  assert.equal(end.state.shifts[0].cash,0);
  assert.equal(end.state.transactions[0].returns.length,2);
  await admin('returnSaleItems',[sale.id,[1],2],undefined,400);
});

test('manager POS and management stay within assigned branches, including after a role change', async t => {
  const {client,issueOwnerLink} = await fixture(t);
  const admin = client(), manager = client(), clerk = client();
  const {session} = await admin('setup',[{...owner,setupToken:issueOwnerLink(),legacy:POS_SEED_STATE}]);
  const profile = {name:'North',code:'N',address:'North Road',contact:'5551234',
    active:true,managerId:session.userId,employeeIds:[]};
  const {result:north} = await admin('saveBranch',[profile]);
  const {result:south} = await admin('saveBranch',[{...profile,name:'South',code:'S'}]);
  const {result:local} = await admin('addStaffUser',[{...staff,branchIds:['main',south]},password]);
  const {result:remote} = await admin('addStaffUser',[{...staff,email:'south@example.test',branchIds:[south]},password]);
  const login = {email:'manager@example.test',password};
  const input = {name:'Manager',email:login.email,role:'Branch Manager',branchIds:['main',north]};
  await admin('addStaffUser',[{...input,role:'Owner'},password],undefined,400);
  await admin('addStaffUser',[{...input,branchIds:[north,north]},password],undefined,400);
  const {result:user} = await admin('addStaffUser',[input,password]);
  await admin('saveBranch',[{...profile,id:north,managerId:user.id,employeeIds:[user.id]}]);
  const {state} = await manager('login',[login]);
  assert.deepEqual(state.branchOptions.map(b=>b.id),['main',north]);
  assert.ok(!state.users.some(u=>u.id===remote.id));
  assert.equal(state.transactions.length,0); // Unassigned history stays Owner-only.
  for (const action of ['saveBranch','updateSettings','getConsolidatedInventory','legacyHistory','backup',
    'addStaffUser','updateStaffUser','resetCashierPassword','updateProduct','setArchived']) {
    await manager(action,[],undefined,403);
  }
  await manager('switchBranch',[south],undefined,403);
  await manager('setBranchAccess',[remote.id,false],undefined,403);
  await manager('setBranchAccess',[user.id,false],undefined,403);
  await manager('setBranchAccess',[local.id,false]);
  const access = await clerk('login',[{email:staff.email,password}]);
  assert.deepEqual(access.state.branchOptions.map(b=>b.id),[south]);
  await clerk('switchBranch',['main'],undefined,403);
  await clerk('setBranchAccess',[local.id,true],undefined,403);
  await manager('setBranchAccess',[local.id,true]);
  const product = state.products.find(p=>p.active && p.stockKg>3);
  const adjustment = {productId:product.id,mode:'add',quantity:2,reason:'count'};
  await manager('adjustStock',[{...adjustment,branchId:south}],undefined,403);
  await manager('adjustStock',[adjustment]);
  const sale = {paymentMethod:'Cash',amountTendered:10000,expectedTotal:product.retailPrice,
    customerId:'cust-walkin',items:[{productId:product.id,quantity:1,sellingType:'Retail'}]};
  const receipt = await manager('completeSale',[sale]);
  assert.equal(receipt.result.cashierId,user.id);
  assert.equal(receipt.state.transactions[0].branchId,'main');
  const transfer = {requestId:randomUUID(),sourceId:'main',destinationId:north,lines:[{productId:product.id,quantity:1}]};
  await manager('sendTransfer',[{...transfer,destinationId:south}],undefined,403);
  const sent = await manager('sendTransfer',[transfer]);
  await manager('switchBranch',[north]);
  await manager('receiveTransfer',[sent.result]);
  await admin('status');
  await admin('switchBranch',[south]);
  await admin('assignProduct',[product.id]);
  await admin('adjustStock',[adjustment]);
  const outside = await admin('sendTransfer',[{...transfer,sourceId:south,requestId:randomUUID()}]);
  const refreshed = await manager('status');
  assert.ok(!refreshed.state.transfers.some(t => t.id === outside.result));
  await manager('receiveTransfer',[outside.result],undefined,403);
  await manager('openShift',[0]);
  await admin('status');
  await admin('updateStaffUser',[user.id,{role:'Cashier'}],undefined,400);
  await manager('closeShift',[0]);
  await admin('status');
  await admin('updateStaffUser',[user.id,{role:'Cashier',branchIds:[north]}]);
  await manager('adjustStock',[adjustment],undefined,401);
  const changed = await manager('login',[login]);
  assert.equal(changed.session.role,'Cashier');
  assert.equal(changed.state.branchId,north);
  await manager('adjustStock',[adjustment],undefined,403);
  await manager('switchBranch',['main'],undefined,403);
  await admin('updateStaffUser',[user.id,{role:'Branch Manager'}]);
  assert.equal((await manager('login',[login])).session.role,'Branch Manager');
  await manager('adjustStock',[adjustment]);
});

test('legacy cashier contact retains POS access until explicit role review', async t => {
  const {client,issueOwnerLink,dir} = await fixture(t);
  const admin = client(), employee = client();
  await admin('setup',[{...owner,setupToken:issueOwnerLink(),legacy:POS_SEED_STATE}]);
  const {result} = await admin('addStaffUser',[staff,password]);
  const db = new DatabaseSync(join(dir,'store.sqlite'));
  db.prepare('UPDATE branches SET managerId=? WHERE id=?').run(result.id,'main');
  db.close();
  const login = {email:staff.email,password};
  const before = await employee('login',[login]);
  assert.equal(before.session.role,'Cashier');
  assert.equal(before.state.branchId,'main');
  await employee('adjustStock',[],undefined,403);
  const review = await admin('status');
  assert.equal(review.state.branches[0].managerId,result.id);
  const edited = await admin('updateStaffUser',[result.id,{role:'Branch Manager',branchIds:['main']}]);
  assert.deepEqual(edited.state.branches[0].employeeIds,review.state.branches[0].employeeIds);
  assert.deepEqual(edited.state.products,review.state.products);
  assert.deepEqual(edited.state.transactions,review.state.transactions);
  assert.equal((await employee('login',[login])).session.role,'Branch Manager');
});

test('Owner can set up a branch and manager in either order without temporary access elsewhere', async t => {
  const {client,issueOwnerLink} = await fixture(t);
  const admin = client(), first = client(), second = client();
  const {session} = await admin('setup',[{...owner,setupToken:issueOwnerLink()}]);
  const branch = {name:'North',code:'N',address:'North Road',contact:'12345',active:true,
    managerId:session.userId,employeeIds:[]};
  const manager = {...staff,role:'Branch Manager',branchIds:[]};
  const login = {email:manager.email,password};

  await admin('addStaffUser',[{...staff,branchIds:[]},password],undefined,400);
  const pending = await admin('addStaffUser',[manager,password]);
  const id = pending.result.id;
  assert.ok(pending.state.branches.every(b => !b.employeeIds.includes(id)));
  await first('login',[login],undefined,403);
  await first('openShift',[0],undefined,401);
  await admin('saveBranch',[{...branch,managerId:id}],undefined,400);
  const north = await admin('saveBranch',[{...branch,managerId:id,employeeIds:[id]}]);
  const assigned = await first('login',[login]);
  assert.equal(assigned.session.role,'Branch Manager');
  assert.deepEqual(assigned.state.branchOptions.map(b => b.id),[north.result]);
  await first('switchBranch',['main'],undefined,403);

  const south = await admin('saveBranch',[{...branch,name:'South',code:'S'}]);
  const other = {...manager,email:'second@example.test',branchIds:[south.result]};
  await admin('addStaffUser',[other,password]);
  const access = await second('login',[{email:other.email,password}]);
  assert.deepEqual(access.state.branchOptions.map(b => b.id),[south.result]);
  await second('switchBranch',[north.result],undefined,403);
  await admin('updateStaffUser',[id,{branchIds:[]}],undefined,400);
});

test('create a branch and its manager in one Owner-only transaction', async t => {
  const {client,issueOwnerLink,dir} = await fixture(t);
  const admin = client(), manager = client();
  const {state:before} = await admin('setup',[{...owner,setupToken:issueOwnerLink()}]);
  const newManager = {name:'West Manager',email:'west@example.test',password};
  const profile = {name:'West',code:'WEST',address:'West Road',contact:'5551234',
    active:true,managerId:'',employeeIds:[],newManager};
  await admin('saveBranch',[{...profile,code:before.branches[0].code}],undefined,400);
  await admin('saveBranch',[{...profile,newManager:{...newManager,email:owner.email}}],undefined,400);
  await admin('saveBranch',[{...profile,newManager:{...newManager,password:'short'}}],undefined,400);
  await admin('saveBranch',[{...profile,newManager:{...newManager,role:'Owner'}}],undefined,400);
  await admin('saveBranch',[{...profile,active:false}],undefined,400);
  const db = new DatabaseSync(join(dir,'store.sqlite'),{readOnly:true});
  try {
    assert.equal(db.prepare('SELECT count(*) AS n FROM credentials').get().n,1);
    assert.equal(db.prepare('SELECT count(*) AS n FROM branches').get().n,1);
    const after = await admin('status');
    assert.deepEqual(after.state.users,before.users);
    const {result:id,state} = await admin('saveBranch',[profile]);
    const created = state.users.find(u => u.email === newManager.email);
    const branch = state.branches.find(b => b.id === id);
    assert.equal(created.role,'Branch Manager');
    assert.equal(branch.managerId,created.id);
    assert.deepEqual(branch.employeeIds,[created.id]);
    assert.equal(JSON.stringify(state).includes(password),false);
    const login = await manager('login',[{email:newManager.email,password}]);
    assert.deepEqual(login.state.branchOptions.map(b => b.id),[id]);
    await manager('switchBranch',['main'],undefined,403);
    await manager('saveBranch',[profile],undefined,403);
    await admin('switchBranch',[id]);
    const edited = await admin('saveBranch',[{...profile,id,name:'West Center',employeeIds:[created.id],
      newManager:{...newManager,email:'replacement@example.test'}}]);
    assert.equal(edited.state.settings.branchName,'West Center');
    assert.equal(edited.state.branches.find(b => b.id === id).employeeIds.length,2);
    assert.equal(JSON.stringify(db.prepare('SELECT * FROM audit').all()).includes(password),false);
  } finally { db.close(); }
});

test('sealed rice has independent balances and atomic, retry-safe repacking', async t => {
  const {client,issueOwnerLink} = await fixture(t);
  const admin = client();
  const legacy = {...POS_SEED_STATE,transactions:[],purchaseOrders:[],stockMovements:[]};
  await admin('setup',[{...owner,setupToken:issueOwnerLink(),legacy}]);
  const loose = legacy.products[0];
  async function pack(kg, stockKg = 0) {
    const unit = kg >= 25 ? 'sack' : 'pack';
    const {result} = await admin('addProduct',[{...loose,sku:'PACK-'+kg,barcode:'000'+kg,
      name:'Jasmine '+kg+' kg',looseRiceId:loose.id,netWeightKg:kg,retailUnit:unit,wholesaleUnit:unit,
      sackWeightKg:1,stockKg,unitCost:kg*55,retailPrice:kg*70,wholesalePrice:kg*65}]);
    return result.id;
  }
  const sack = await pack(50, 1), five = await pack(5), ten = await pack(10);
  const balances = res => [sack,five,ten,loose.id].map(id => res.state.products.find(p=>p.id===id).stockKg);
  const move = (productId,destinationId,kg,status=200,key=randomUUID()) =>
    admin('repackRice',[{productId,destinationId,kg}],undefined,status,undefined,key);
  await admin('updateProduct',[five,{netWeightKg:10}],undefined,400);
  await move(sack,five,5,400);
  await move(sack,five,100,400);
  await move(loose.id,legacy.products[2].id,10,400);
  const key = randomUUID();
  await move(sack,five,50,200,key);
  const replay = await move(sack,five,50,200,key);
  assert.deepEqual(balances(replay),[0,10,0,loose.stockKg]);
  assert.equal(replay.state.stockMovements.filter(m => m.referenceId === key).length,2);
  assert.deepEqual(balances(await move(five,ten,20)),[0,6,2,loose.stockKg]);
  assert.deepEqual(balances(await move(ten,loose.id,10)),[0,6,1,loose.stockKg+10]);
  assert.deepEqual(balances(await move(loose.id,ten,10)),[0,6,2,loose.stockKg]);
  const sell = quantity => ({customerId:'cust-walkin',paymentMethod:'Cash',amountTendered:1000,
    expectedTotal:350*quantity,items:[{productId:five,sellingType:'Retail',quantity}]});
  await admin('completeSale',[sell(0.5)],undefined,400);
  const sold = await admin('completeSale',[sell(1)]);
  assert.deepEqual(balances(sold),[0,5,2,loose.stockKg]);
  const restored = await admin('voidTransaction',[sold.result.id]);
  assert.deepEqual(balances(restored),[0,6,2,loose.stockKg]);

  // A branch may stock sealed packs without carrying the loose parent.
  const {result:north} = await admin('saveBranch',[{name:'North',code:'N',address:'Road',contact:'123',
    active:true,managerId:restored.session.userId,employeeIds:[]}]);
  await admin('switchBranch',[north]);
  await admin('assignProduct',[loose.id]);
  await admin('updateProduct',[loose.id,{category:'Food & Grocery',subcategory:''}],undefined,400);
  const {result:south} = await admin('saveBranch',[{name:'South',code:'S',address:'Road',contact:'123',
    active:true,managerId:restored.session.userId,employeeIds:[]}]);
  await admin('switchBranch',[south]);
  await admin('assignProduct',[five]);
  const edited = await admin('updateProduct',[five,{warehouseBin:'Shelf B'}]);
  assert.deepEqual(edited.state.products.map(p => [p.id,p.warehouseBin]),[[five,'Shelf B']]);
  await admin('assignProduct',[loose.id]);
  await admin('setArchived',['products',ten,true],undefined,400);
  await admin('switchBranch',['main']);
  assert.deepEqual(balances(await admin('status')),[0,6,2,loose.stockKg]);
});
