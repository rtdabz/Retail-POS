import { remainingSale } from '../src/services/returns.ts';
import { branchStore } from './branches.mjs';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scryptSync, timingSafeEqual, randomUUID } from 'node:crypto';
import { mkdirSync, existsSync } from 'node:fs';
import { dataDir, testStore } from './store-directory.mjs';
import { installerDirectory, installerName } from './installer.mjs';
import { deviceRegistry } from './devices.mjs';
import { forward, pairDevice } from './device-client.mjs';
import { open } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { join } from 'node:path';
import { createEngine } from '../src/services/storeEngine.ts';
import { POS_SEED_STATE } from '../src/data/posSeedData.ts';

const ensure = (condition, message, status = 400) => {
  if (!condition) throw Object.assign(new Error(message), { status });
};
const digest = (secret, salt = randomBytes(16).toString('hex')) =>
  salt + ':' + scryptSync(secret, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 }).toString('hex');
function matches(secret, hash) {
  const computed = digest(String(secret ?? ''), hash.split(':')[0]);
  return timingSafeEqual(Buffer.from(computed), Buffer.from(hash));
}
function password(value) {
  ensure(typeof value === 'string' && value.trim().length >= 12 && value.length <= 256,
    'Use a password of 12 to 256 characters.');
  return digest(value);
}
function pin(value) {
  ensure(typeof value === 'string' && /^\d{6}$/.test(value), 'Use a six-digit approval PIN.');
  return digest(value);
}
function identity(input) {
  const name = String(input.name ?? '').trim();
  const email = String(input.email ?? '').trim().toLowerCase();
  ensure(name && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 'Enter a name and valid email.');
  return { name, email };
}
function initialStore(legacy) {
  const defaults = POS_SEED_STATE;
  if (legacy) {
    for (const key of ['transactions','customers','products','stockMovements','activities','purchaseOrders','suppliers']) {
      ensure(Array.isArray(legacy[key]), 'Invalid local records. The original store was left intact.');
    }
    ensure(legacy.customers.some(c => c.id === 'cust-walkin') && legacy.settings?.registerId,
      'Local records are incomplete.');
    const state = { ...defaults, ...legacy, users: [], shifts: [], audit: [] };
    state.settings = { ...defaults.settings, ...legacy.settings, bir: { ...defaults.settings.bir, ...legacy.settings.bir } };
    return state;
  }
  return { ...defaults, products: [], suppliers: [], customers: [{ ...defaults.customers[0],
    totalSpent: 0, ordersCount: 0, lastOrderDate: 'â€”', creditBalance: 0 }],
    stockMovements: [], transactions: [], purchaseOrders: [], warnings: [], activities: [],
    baselineRevenueOffset: 0, baselineTransactionsOffset: 0, baselineWeightOffsetKg: 0,
    users: [], shifts: [], audit: [] };
}
const staffRoles = ['Branch Manager', 'Cashier'];
const posActions = new Set(['switchBranch','addCustomer','completeSale','refundTransaction','returnSaleItems',
  'voidTransaction','settleTransactionCredit','openShift','closeShift','changeSecrets']);
const managerActions = new Set(['adjustStock','sendTransfer','repackRice','receiveTransfer','setBranchAccess']);
const engineActions = new Set(['setArchived','addProduct','updateProduct','adjustStock','repackRice','createPurchaseOrder',
  'receivePurchaseOrder','addSupplier','updateSettings']);
const inventoryActions = new Set(['assignProduct','addProduct','adjustStock','repackRice','completeSale','refundTransaction','returnSaleItems','voidTransaction',
  'receivePurchaseOrder','sendTransfer','receiveTransfer','createPurchaseOrder']);
const actions = new Set([...posActions, ...managerActions, ...engineActions, 'availableProducts','assignProduct','getConsolidatedInventory',
  'legacyHistory','saveBranch','resetCashierPassword','addStaffUser','updateStaffUser','backup','updateCredit']);
const cents = n => Math.round(n * 100) / 100;
// Keep existing fixed drawers. New staff follow the selected branch's register.
function registerFor(state, user) {
  if (user.role === 'Owner') return state.settings.registerId;
  return user.assignedRegister || state.settings.registerId;
}

function view(state, user, branch) {
  if (user.role === 'Branch Manager') {
    const users = state.users.filter(u => !u.archivedAt && branch.employeeIds.includes(u.id))
      .map(({pausedBranchIds, ...staff}) => ({ ...staff, pausedBranchIds: pausedBranchIds?.filter(id => id === branch.id) }));
    return { ...state, users, suppliers: [], audit: [], activities: [], branches: undefined, transfers: [] };
  }
  if (user.role === 'Owner') return state;
  const transactions = state.transactions.filter(t => t.cashierId === user.id);
  return {
    ...state, transactions, users: [], suppliers: [], stockMovements: [], purchaseOrders: [],
    warnings: [], activities: [], audit: [], shifts: state.shifts.filter(s => s.userId === user.id),
    settings: { ...state.settings, registerId: registerFor(state, user), dailySalesTarget: 0 },
    products: state.products.filter(p => p.active && !p.archivedAt).map(p => ({ ...p, unitCost: undefined, revenueToday: 0, soldKgToday: 0, supplierId: '' })),
    customers: state.customers.filter(c => !c.archivedAt).map(c => {
      const sales = transactions.filter(t => t.customerId === c.id && t.status !== 'Refunded');
      return { ...c, totalSpent: cents(sales.reduce((n,t) => n + remainingSale(t).amount, 0)), ordersCount: sales.length,
        lastOrderDate: sales[0]?.transactionDate ?? 'â€”' };
    }),
  };
}

export { dataDir };
export function createApi(directory = dataDir, releases = installerDirectory, options = {}) {
  let connection = options.connection;
  let pairing = false, revoked = false;
  const preview = testStore && directory === dataDir;
  if (preview && !existsSync(join(directory, 'store.sqlite'))) {
    throw new Error('The seeded Retail POS test database is missing.');
  }
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(directory,'store.sqlite'));
  let branches;
  try {
    db.exec('PRAGMA busy_timeout=5000');
    const version = db.prepare('PRAGMA user_version').get().user_version;
    if (version < 2 && db.prepare("SELECT 1 FROM sqlite_master WHERE name='store'").get() &&
        db.prepare('SELECT 1 FROM store WHERE id=1').get()) {
      const path = join(directory,'backup-before-inventory-' + Date.now() + '.sqlite');
      db.prepare('VACUUM INTO ?').run(path);
      const snapshot = new DatabaseSync(path,{readOnly:true});
      try { ensure(snapshot.prepare('PRAGMA integrity_check').get().integrity_check === 'ok','Invalid backup.'); }
      finally { snapshot.close(); }
    }
    db.exec('CREATE TABLE IF NOT EXISTS store (id INTEGER PRIMARY KEY, version INTEGER, body TEXT);' +
    'CREATE TABLE IF NOT EXISTS credentials (id TEXT PRIMARY KEY, password TEXT, pin TEXT);' +
    'CREATE TABLE IF NOT EXISTS bootstrap (id INTEGER PRIMARY KEY, token TEXT, expires INTEGER);' +
    'CREATE TABLE IF NOT EXISTS migration (original TEXT);' +
    'CREATE TABLE IF NOT EXISTS audit (at TEXT, actor TEXT, action TEXT, detail TEXT);');
    branches = branchStore(db, () => structuredClone(initialStore()));
  } catch (error) {
    db.close();
    throw error;
  }
  // Only local startup code can issue an Owner setup link.
  const needsSetup = () => !db.prepare('SELECT 1 FROM store WHERE id=1').get();
  function issueOwnerLink() {
    ensure(needsSetup(), 'An Owner already exists.',409);
    const token = randomBytes(32).toString('hex');
    db.prepare('INSERT OR REPLACE INTO bootstrap VALUES(1,?,?)').run(digest(token), Date.now() + 30 * 60000);
    return token;
  }
  const sessions = new Map();
  const failures = new Map();
  const dummy = digest(randomUUID());
  function check(key, valid) {
    const prior = failures.get(key);
    const attempts = prior && prior.until > Date.now() ? prior : { count: 0, until: Date.now() + 300000 };
    ensure(attempts.count < 5, 'Too many attempts. Try again in five minutes.', 429);
    if (!valid()) {
      attempts.count++;
      failures.set(key, attempts);
      ensure(false, 'Incorrect credentials or inactive account.', 403);
    }
    failures.delete(key);
  }
  function backup(manual) {
    const filename = join(directory, 'backup-' + (manual ? Date.now() : new Date().toLocaleDateString('sv-SE')) + '.sqlite');
    if (!existsSync(filename)) db.prepare('VACUUM INTO ?').run(filename);
  }
  const devices = deviceRegistry(db, directory,
    (req,res) => handle(req,res,() => res.writeHead(404).end(),true), ensure, options.network);

  function execute(body, token, res, device) {
    const { action, args = [], approval } = body;
    const now = new Date().toISOString();
    for (const [id,active] of sessions) if (active.expires <= Date.now()) sessions.delete(id);
    const row = db.prepare('SELECT * FROM store WHERE id=1').get();
    let shared = row && JSON.parse(row.body);
    let state;
    let branch, operation;
    let profiles;
    let version = row?.version ?? 0;
    let session = sessions.get(token);
    if (session?.deviceId !== device?.id) session = undefined;
    let user = shared?.users.find(u => u.id === session?.userId && !u.archivedAt && u.status === 'Active');

    function accessible() {
      profiles ??= branches.list();
      return profiles.filter(b => (!device || (device.branchId === b.id && user.role === 'Cashier')) &&
        (user.role === 'Owner' || (staffRoles.includes(user.role) && b.active && b.employeeIds.includes(user.id) && !user.pausedBranchIds?.includes(b.id))));
    }
    function select(id) {
      branch = accessible().find(b => b.id === id);
      ensure(branch, 'Branch access unavailable.',403);
      state = branches.read(branch, shared);
    }
    if (user && action !== 'login') {
      if (accessible().some(b => b.id === session.branchId)) select(session.branchId);
      else {
        sessions.delete(token);
        user = undefined;
      }
    }
    const audit = (event, detail = '') => db.prepare('INSERT INTO audit VALUES(?,?,?,?,?)')
      .run(now, user.name + ' (' + user.email + ')', event, detail, branch?.id ?? 'main');
    function commit(next) {
      if (next) shared = branches.write(branch.id,next,state,operation ?? {action});
      const result = db.prepare('UPDATE store SET version=version+1, body=? WHERE version=? AND id=1')
        .run(JSON.stringify(shared), version);
      ensure(result.changes === 1, 'Store changed. Refresh and retry.', 409);
      profiles = undefined;
      select(branch.id);
      version++;
    }
    function response(result) {
      const data = view(state,user,branch);
      data.branchId = branch.id;
      data.branchOptions = accessible().map(({id,name,code,active}) => ({id,name,code,active}));
      if (user.role === 'Owner') {
        data.users = state.users.map(u => u.role === 'Owner' ? { ...u, assignedRegister: data.settings.registerId } : u);
        data.branches = accessible();
        data.transfers = branches.history(branch.id);
      }
      if (user.role === 'Branch Manager') {
        const allowed = new Set(accessible().map(b => b.id));
        data.branches = accessible().map(b => ({ ...b, managerId: '', employeeIds: [] }));
        data.transfers = branches.history(branch.id).filter(t => allowed.has(t.sourceId) && allowed.has(t.destinationId));
      }
      if (user.role === 'Owner') data.audit = db.prepare('SELECT * FROM audit WHERE branchId=? ORDER BY rowid DESC LIMIT 100').all(branch.id);
      return { version, result, state: data, session: { userId: user.id, name: user.name,
        email: user.email, role: user.role, initials: user.initials, assignedRegister: data.settings.registerId,
        signedInAt: session.signedInAt, binding: session.binding } };
    }
    if (action === 'status') return { ...(user ? response() : { setup: !shared }), testStore: preview };
    if (action === 'setup' || action === 'login') {
      const input = args[0];
      if (action === 'setup') {
        ensure(!device && !pairing, 'Owner setup unavailable.',403);
        ensure(!shared, 'An Owner already exists.',409);
        const invite = db.prepare('SELECT * FROM bootstrap WHERE id=1').get();
        ensure(invite && invite.expires > Date.now() && matches(input.setupToken, invite.token),
          'This Owner setup link is invalid or expired. Request a new link on the register computer.',403);
        db.exec('DELETE FROM bootstrap');
        state = initialStore(input.legacy);
        const info = identity(input);
        user = { ...info, id: randomUUID(), role: 'Owner', status: 'Active', assignedRegister: state.settings.registerId,
          initials: info.name.split(/\s+/).map(n => n[0]).slice(0,2).join('').toUpperCase(), lastActive: now };
        state.users = [user];
        db.prepare('INSERT INTO credentials VALUES(?,?,?)').run(user.id, password(input.password), pin(input.pin));
        if (input.legacy) db.prepare('INSERT INTO migration VALUES(?)').run(JSON.stringify(input.legacy));
        shared = branches.initialize(state);
        db.prepare('INSERT INTO store VALUES(1,1,?)').run(JSON.stringify(shared));
        version = 1;
        audit('Owner setup', input.legacy ? 'Imported local records' : 'New store');
      } else {
        ensure(shared, 'This register is awaiting setup by the store owner.',403);
        user = shared.users.find(u => u.email === String(input.email).trim().toLowerCase());
        if (device) ensure(user?.role === 'Cashier', 'Sign in with a cashier account for this branch.',403);
        const key = user && db.prepare('SELECT password FROM credentials WHERE id=?').get(user.id);
        check('login:' + (user?.id ?? 'unknown'), () => matches(input.password, key?.password ?? dummy) && !user?.archivedAt && user?.status === 'Active');
        user.lastActive = now;
        db.prepare('UPDATE store SET body=? WHERE id=1').run(JSON.stringify(shared));
      }
      const initialBranch = accessible().find(b => b.active);
      ensure(initialBranch, 'No active branch access. Ask the Owner to assign or resume a branch.',403);
      select(initialBranch.id);
      const duration = input.remember ? 43200 : 28800;
      session = { deviceId: device?.id, branchId: branch.id, userId: user.id, signedInAt: now, expires: Date.now() + duration * 1000, binding: randomUUID() };
      sessions.delete(token);
      const id = randomBytes(32).toString('hex');
      sessions.set(id,session);
      res.setHeader('Set-Cookie','rf_session=' + id + '; HttpOnly; SameSite=Strict; Path=/api' +
        (input.remember ? '; Max-Age=' + duration : ''));
      audit('Sign in');
      return response();
    }
    ensure(user && session.binding === body.binding,'Session ended. Sign in again.',401);
    if (['listDevices','inviteDevice','renameDevice','revokeDevice','setSharing'].includes(action)) {
      ensure(!device && user.role === 'Owner', 'Access denied.',403);
      if (action === 'setSharing') {
        ensure(typeof args[0] === 'boolean','Invalid sharing option.');
        return { toggle: args[0] };
      }
      return { result: devices.manage(action,args[0],branches.list(),audit) };
    }
    if (action === 'downloadInstaller') {
      ensure(user.role === 'Owner', 'Access denied.', 403);
      return {};
    }
    if (action === 'logout') {
      sessions.delete(token);
      res.setHeader('Set-Cookie','rf_session=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0');
      audit('Sign out');
      return {};
    }
    ensure(actions.has(action) && Array.isArray(args), 'Unknown action.');
    const owner = user.role === 'Owner';
    const manager = user.role === 'Branch Manager';
    ensure(owner || posActions.has(action) || (manager && managerActions.has(action)), 'Access denied.',403);
    if (action === 'repackRice' || action === 'adjustStock' || action === 'completeSale') {
      ensure(args[0]?.branchId === undefined || args[0].branchId === branch.id, 'Wrong branch.',403);
    }
    if (manager && action === 'sendTransfer') {
      ensure(args[0]?.sourceId === branch.id && accessible().some(b => b.id === args[0]?.destinationId),
        'Transfer outside assigned branches.',403);
    }
    if (manager && action === 'receiveTransfer') {
      const transfer = db.prepare('SELECT sourceId FROM transfers WHERE id=? AND destinationId=?').get(args[0],branch.id);
      ensure(transfer && accessible().some(b => b.id === transfer.sourceId),'Transfer unavailable.',403);
    }
    if (action === 'availableProducts') return response(branches.availableProducts(branch.id));
    if (action === 'getConsolidatedInventory') return response(branches.consolidated());
    if (action === 'legacyHistory') return response([
      ...db.prepare('SELECT * FROM legacy_history').all().map(r=>({kind:r.kind,record:JSON.parse(r.body)})),
      ...db.prepare('SELECT * FROM audit WHERE branchId IS NULL').all().map(record=>({kind:'audit',record})),
    ]);
    if (inventoryActions.has(action)) {
      const key = body.requestId;
      ensure(typeof key==='string' && /^[a-zA-Z0-9_-]{8,100}$/.test(key),'Missing inventory request ID. Reload this register.');
      const fingerprint = createHash('sha256').update(JSON.stringify([action,args])).digest('hex');
      const saved = db.prepare('SELECT * FROM inventory_operations WHERE request_id=?').get(key);
      if (saved) {
        ensure(saved.branch_id===branch.id && saved.actor_id===user.id && saved.fingerprint===fingerprint,
          'Inventory request ID already used.',409);
        return response(JSON.parse(saved.result));
      }
      operation = {key,action,actor:user.name,now};
      db.prepare('INSERT INTO inventory_operations(request_id,branch_id,actor_id,action,fingerprint) VALUES(?,?,?,?,?)')
        .run(key,branch.id,user.id,action,fingerprint);
    }
    ensure(body.version === version, 'Records changed. Review refreshed data and try again.',409);
    const input = args[0];
    if (action === 'switchBranch') {
      select(input);
      session.branchId = branch.id;
      session.binding = randomUUID();
      return response();
    }
    function createStaff(engine, account, secret, role) {
      const info = identity(account);
      ensure(!shared.users.some(u => u.email === info.email), 'Email already registered. Select the existing account.');
      const staff = engine.addStaffUser({ ...info, role, assignedRegister: '', status:'Active' });
      db.prepare('INSERT INTO credentials VALUES(?,?,NULL)').run(staff.id, password(secret));
      return staff;
    }
    if (action === 'saveBranch') {
      const { newManager, ...profile } = input;
      let created;
      if (newManager !== undefined) {
        ensure(profile.active === true && !profile.managerId && Array.isArray(profile.employeeIds),
          'Choose an active branch and one manager.');
        ensure(typeof newManager?.name === 'string' && typeof newManager.email === 'string' &&
          Object.keys(newManager).every(key => ['name','email','password'].includes(key)), 'Invalid manager details.');
        // Save only the shared identity here. Writing the current branch snapshot could overwrite the edited profile.
        const staffEngine = createEngine(state,user);
        created = createStaff(staffEngine,newManager,newManager.password,'Branch Manager');
        shared.users = staffEngine.getState().users;
        profile.managerId = created.id;
        profile.employeeIds.push(created.id);
      }
      const id = branches.save(profile,shared,now);
      if (created) audit('addStaffUser',JSON.stringify([created.email,created.role,[id]]));
      audit(action,id);
      commit();
      return response(id);
    }
    ensure(branch.active || ['backup','changeSecrets'].includes(action),'Inactive branch. History is read-only.',403);
    if (action === 'receiveTransfer') {
      branches.prepareReceipt(branch.id,input,state);
      select(branch.id);
    }
    const engine = createEngine(state,user);
    const register = registerFor(state, user);
    const shift = state.shifts.find(s => s.userId === user.id && !s.closed);
    let result;
    let detail = '';
    function approve() {
      if (owner) return;
      const approver = state.users.find(u => u.role === 'Owner' && u.status === 'Active');
      const key = db.prepare('SELECT pin FROM credentials WHERE id=?').get(approver.id);
      check('approval', () => matches(approval,key.pin));
      detail += ' Â· Approved by ' + approver.name;
    }
    const reversal = action === 'returnSaleItems' || action === 'refundTransaction' || action === 'voidTransaction';
    if (action === 'completeSale' || reversal) {
      const occupied = state.shifts.some(s => !s.closed && s.register === register && s.userId !== user.id);
      ensure(!occupied, 'Another operator has this drawer open. Close their shift before taking over.');
    }
    if (action === 'assignProduct') {
      ensure(typeof input === 'string', 'Choose a catalog product.');
      branches.assignProduct(branch.id,input,state.settings.defaultReorderPoint);
      detail = input;
    } else if (action === 'sendTransfer' || action === 'receiveTransfer') {
      result = branches.transfer(action,input,branch,engine,user,now);
      detail = result;
    } else if (action === 'completeSale') {
      ensure(['Cash','Card','Bank Transfer','Credit Terms'].includes(input.paymentMethod), 'Choose a payment method.');
      ensure(Array.isArray(input.items) && input.items.length && Number.isFinite(input.amountTendered), 'Invalid sale.');
      if (input.paymentMethod === 'Credit Terms' || input.discountAmount) approve();
      if (input.paymentMethod === 'Credit Terms') {
        ensure(state.customers.find(c => c.id === input.customerId)?.creditLimit > 0, 'Set a customer credit limit first.');
      }
      result = engine.completeSale(input);
      ensure(result.amount === input.expectedTotal, 'The total changed. Review the order.',409);
      result.registerId = register;
      result.shiftId = shift?.id;
      if (shift && result.paymentMethod === 'Cash') shift.cash = cents(shift.cash + result.amount);
      detail = result.receiptNo + ' Â· ' + result.amount + ' Â· ' + result.paymentMethod +
        (result.discountAmount ? ' Â· Discount ' + result.discountAmount : '') + detail;
    } else if (reversal || action === 'settleTransactionCredit') {
      const tx = state.transactions.find(t => t.id === input);
      ensure(tx && tx.branchId === branch.id && (owner || manager || tx.cashierId === user.id), 'Receipt unavailable.',403);
      ensure(reversal ? tx.status !== 'Refunded' : tx.status === 'Pending','Receipt status changed.');
      approve();
      if (reversal) {
        ensure(tx.lines.length && tx.lines.every(l=>state.products.some(p=>p.id===l.productId) &&
          Number.isFinite(l.weightKg) && l.weightKg>0),'Missing original product or quantity.');
        if (action==='returnSaleItems') {
          ensure(Array.isArray(args[1]) && args[2] === (tx.returns?.length ?? 0),'Return changed. Review the receipt.');
        }
        result = engine.refundTransaction(input,action==='voidTransaction',action==='returnSaleItems' ? args[1] : undefined);
        const refunded = engine.getState().transactions.find(t => t.id === tx.id);
        Object.assign(refunded.returns.at(-1),{at:now,shiftId:shift?.id});
        if (refunded.status==='Refunded') {
          refunded.refundedAt = now;
          refunded.refundShiftId = shift?.id;
        }
      } else engine.settleTransactionCredit(input);
      if (shift && reversal && tx.paymentMethod === 'Cash') shift.cash = cents(shift.cash - result);
      detail = tx.receiptNo + ' Â· ' + (reversal ? result : remainingSale(tx).amount) + detail;
    } else if (action === 'addCustomer') {
      const {name,phone,email,address,type} = input;
      ensure(typeof name === 'string' && name.trim() && typeof phone === 'string' && phone.trim() &&
        typeof email === 'string' && typeof address === 'string' && ['Wholesale','Farm Account','Walk-in'].includes(type), 'Invalid customer.');
      ensure(owner || !input.creditLimit, 'Only the Owner can grant credit.',403);
      ensure(Number.isFinite(input.creditLimit) && input.creditLimit >= 0,'Invalid credit limit.');
      result = engine.addCustomer({ name,phone,email,address,type,creditLimit: owner ? input.creditLimit : 0,creditBalance:0 });
    } else if (action === 'setArchived') {
      const [kind, id, archived] = args;
      if (archived) branches.checkSharedChange(kind,id,shared);
      engine.setArchived(kind, id, archived);
      if (archived && kind === 'users') {
        for (const b of branches.list().filter(b => b.employeeIds.includes(id))) {
          db.prepare('UPDATE branches SET employeeIds=? WHERE id=?').run(JSON.stringify(b.employeeIds.filter(uid => uid !== id)),b.id);
        }
      }
      if (!archived && kind === 'users') {
        db.prepare('UPDATE branches SET employeeIds=? WHERE id=?').run(JSON.stringify([...branch.employeeIds,id]),branch.id);
      }
      const record = state[kind].find(item => item.id === id);
      if (kind === 'users') {
        for (const [tokenId, s] of sessions) if (s.userId === id) sessions.delete(tokenId);
      }
      detail = [archived ? 'Archived' : 'Restored', kind, record.name, id].join(' · ');
    } else if (action === 'updateCredit') {
      ensure(state.customers.some(c => c.id === input && !c.archivedAt), 'Select a current customer.');
      ensure(Number.isFinite(args[1]) && args[1] >= 0, 'Invalid limit.');
      engine.updateCustomer(input,{creditLimit:cents(args[1])});
      detail = input + ' Â· ' + args[1];
    } else if (action === 'setBranchAccess') {
      const [id, enabled] = args;
      const target = state.users.find(u => u.id === id && !u.archivedAt);
      ensure(branch.employeeIds.includes(id) && (target?.role === 'Cashier' ||
        (owner && enabled === true && target?.role === 'Branch Manager')), 'Select a branch cashier.',403);
      ensure(typeof enabled === 'boolean' && target.status === 'Active', 'Check cashier status.');
      ensure(enabled || !state.shifts.some(s => s.userId === id && !s.closed),'Close this shift first.');
      const paused = new Set(target.pausedBranchIds);
      if (enabled) paused.delete(branch.id);
      else paused.add(branch.id);
      engine.updateStaffUser(id,{pausedBranchIds:[...paused]});
      if (!enabled) {
        for (const [key,s] of sessions) if (s.userId === id && s.branchId === branch.id) sessions.delete(key);
      }
      detail = id + (enabled ? ' resumed' : ' paused');
    } else if (action === 'addStaffUser') {
      ensure(staffRoles.includes(input.role) && input.replaceManagerId === undefined &&
        !(input.branchIds !== undefined && input.branchId !== undefined), 'Choose one staff role.');
      const ids = input.branchIds !== undefined ? input.branchIds : [input.branchId ?? branch.id];
      result = createStaff(engine,input,args[1],input.role);
      branches.assign(result,ids,shared);
      detail = JSON.stringify([result.email,result.role,ids]);
    } else if (action === 'resetCashierPassword') {
      const target = state.users.find(u => u.id === input);
      ensure(staffRoles.includes(target?.role) && !target.archivedAt, 'Select a staff account.');
      db.prepare('UPDATE credentials SET password=? WHERE id=?').run(password(args[1]),input);
      for (const [id,s] of sessions) if (s.userId === input) sessions.delete(id);
      detail = target.email;
    } else if (action === 'updateStaffUser') {
      const target = state.users.find(u => u.id === input);
      ensure(staffRoles.includes(target?.role) && !target.archivedAt, 'The Owner account is protected.');
      const patch = args[1];
      ensure(patch && typeof patch === 'object' && !Array.isArray(patch) && Object.keys(patch).length, 'Missing changes.');
      const { role = target.role, status = target.status, branchIds } = patch;
      ensure(staffRoles.includes(role) && ['Active','Inactive'].includes(status) &&
        Object.keys(patch).every(k => ['role','status','branchIds'].includes(k)), 'Invalid staff changes.');
      const ids = branchIds !== undefined ? branchIds : branches.list().filter(b => b.employeeIds.includes(input)).map(b => b.id);
      branches.assign({...target,role,status},ids,shared,target);
      engine.updateStaffUser(input,{status,role,pausedBranchIds:target.pausedBranchIds?.filter(id => ids.includes(id))});
      detail = JSON.stringify([target.email,target.role,role,status,ids]);
      for (const [id,s] of sessions) if (s.userId === input) sessions.delete(id);
    } else if (action === 'changeSecrets') {
      const key = db.prepare('SELECT * FROM credentials WHERE id=?').get(user.id);
      check('login:' + user.id, () => matches(input.current,key.password));
      db.prepare('UPDATE credentials SET password=?, pin=? WHERE id=?').run(
        password(input.password), owner && input.pin ? pin(input.pin) : key.pin, user.id);
      for (const [id,s] of sessions) if (s.userId === user.id && id !== token) sessions.delete(id);
    } else if (action === 'openShift' || action === 'closeShift') {
      ensure(Number.isFinite(input) && input >= 0 && input === cents(input), 'Enter a valid cash count.');
      if (action === 'openShift') {
        ensure(!shift && !state.shifts.some(s => !s.closed && s.register === register), 'This user or drawer already has an open shift.');
        state.shifts.unshift({ branchId:branch.id, id: randomUUID(), userId:user.id, register, name:user.name, opened:now, opening:input, cash:0 });
      } else {
        ensure(owner || !args[1] || args[1] === shift?.id,'Select your own shift.',403);
        const closing = owner && args[1] ? state.shifts.find(s => s.id === args[1] && !s.closed) : shift;
        ensure(closing, 'No open shift.');
        Object.assign(closing, { closed:now, counted:input, variance:cents(input-closing.opening-closing.cash) });
        detail = closing.name + ' Â· Variance ' + closing.variance;
      }
    } else if (action === 'backup') {
      detail = 'Manual snapshot';
    } else if (engineActions.has(action)) {
      if (action === 'updateProduct') {
        ensure(!['stockKg','soldKgToday','revenueToday'].some(key => Object.hasOwn(args[1],key)),
          'Use a stock adjustment to change inventory.');
      }
      if (action === 'updateSettings') {
        if (input.defaultReorderPoint !== undefined) {
          ensure(Number.isFinite(input.defaultReorderPoint) && input.defaultReorderPoint >= 0 &&
            cents(input.defaultReorderPoint) === input.defaultReorderPoint,'Invalid default reorder quantity.');
        }
        if (input.registerId !== undefined) {
          ensure(typeof input.registerId === 'string' && input.registerId.trim(), 'Enter a register name.');
          input.registerId = input.registerId.trim();
          ensure(input.registerId === state.settings.registerId || !state.shifts.some(s => !s.closed),
            'Close open shifts before renaming the register.');
        }
        ensure(input.branchName === undefined || (typeof input.branchName === 'string' && input.branchName.trim() &&
          input.branchName.length <= 100), 'Enter a branch name.');
        for (const [key, max] of [['storeAddress',300],['storeContact',40]]) {
          ensure(input[key] === undefined || (typeof input[key] === 'string' && input[key].length <= max), 'Invalid branch details.');
        }
      }
      result = engine[action](...args);
      detail = typeof input === 'string' ? input : String(input?.productId ?? '');
    }

    if (operation) {
      if (action==='completeSale' || action==='createPurchaseOrder') result.branchId=branch.id;
      operation.referenceId = result?.id ?? (typeof result==='string' ? result : typeof input==='string' ? input : operation.key);
      db.prepare('UPDATE inventory_operations SET result=? WHERE request_id=?')
        .run(JSON.stringify(result ?? null),operation.key);
    }
    audit(action, detail || result?.name || result?.id || register);
    commit(engine.getState());
    return response(result);
  }

  async function handle(req,res,next,remote) {
    if (req.url !== '/api/pos') return next();
    res.setHeader('Content-Type','application/json');
    res.setHeader('Cache-Control','no-store');
    try {
      ensure(req.method === 'POST' && req.headers['content-type'] === 'application/json' &&
        (remote ? !req.headers.origin : /^(\[::1\]|localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host) &&
        req.headers.origin === 'http://' + req.headers.host &&
        ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)), 'Invalid register request.',403);
      const hasCredential = remote && Boolean(req.headers.authorization);
      let raw = '';
      req.setEncoding('utf8');
      for await (const part of req) {
        raw += part;
        ensure(raw.length <= (remote ? hasCredential ? 1_000_000 : 512 : 16_000_000),'Request too large.',413);
      }
      const body = JSON.parse(raw);
      ensure(typeof body?.action === 'string' && Array.isArray(body.args ?? []) &&
        (body.binding === undefined || typeof body.binding === 'string'), 'Invalid register request.');
      const token = req.headers.cookie?.match(/(?:^|; )rf_session=([a-f0-9]+)/)?.[1];
      if (remote && !hasCredential) {
        ensure(body.action === 'activateDevice', 'Device activation required.',403);
        return res.end(JSON.stringify(devices.activate(body.args?.[0])));
      }
      if (!remote && body.action === 'pairDevice') {
        ensure(options.saveConnection && needsSetup() && (!connection || revoked) && !pairing, 'Pairing unavailable.',403);
        pairing = true;
        try {
          const paired = await pairDevice(body.args?.[0]);
          options.saveConnection(paired);
          connection = paired;
          revoked = false;
          db.exec('DELETE FROM bootstrap');
          return res.end('{}');
        } finally { pairing = false; }
      }
      if (!remote && connection) {
        const upstream = await forward(connection,body,token);
        if (upstream.status === 410) {
          revoked = true;
          return res.writeHead(410).end(JSON.stringify({ error: 'Device revoked. Ask the owner for a new activation code.' }));
        }
        if (upstream.cookie) res.setHeader('Set-Cookie',upstream.cookie);
        return res.writeHead(upstream.status).end(JSON.stringify(upstream.data));
      }
      const device = remote ? devices.authenticate(req.headers.authorization) : undefined;
      db.exec('BEGIN IMMEDIATE');
      let reply;
      try {
        reply = execute(body,token,res,device);
        db.exec('COMMIT');
      } catch (error) { db.exec('ROLLBACK'); throw error; }
      if (reply.toggle !== undefined) reply = { result: await devices.toggle(reply.toggle) };
      if (body.action === 'downloadInstaller') {
        const file = await open(join(releases, installerName), 'r').catch(() => null);
        ensure(file, 'Windows installer unavailable. Ask the register administrator to build it.', 404);
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', 'attachment; filename="' + installerName + '"');
        await pipeline(file.createReadStream(), res);
        return;
      }
      if (reply.state && !['getConsolidatedInventory','legacyHistory'].includes(body.action) && (actions.has(body.action) || body.action === 'setup')) {
        try { backup(body.action === 'backup'); }
        catch { reply.warning = 'Saved, but backup failed. Check available space.'; }
      }
      res.end(JSON.stringify(reply));
    } catch (error) {
      if (res.destroyed || res.headersSent) return;
      res.statusCode = error.status ?? 400;
      res.end(JSON.stringify({error: error.code && /UNIQUE constraint failed: products/.test(error.message) ? 'SKU or barcode already exists. Use Add from catalog for an existing product.' : error.status || !error.code ? error.message : 'Unable to save store data.'}));
    }
  }
  const middleware = (req,res,next) => handle(req,res,next,false);
  return { middleware, needsSetup, issueOwnerLink, close: () => { devices.stop(); db.close(); } };
}
