import { createHash, randomBytes, randomUUID, X509Certificate } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:https';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const hash = value => createHash('sha256').update(value).digest('base64url');
const secret = () => randomBytes(32).toString('base64url');
const require = createRequire(import.meta.url);

function identity(path) {
  if (existsSync(path)) return JSON.parse(readFileSync(path, 'utf8'));
  const { pki, md } = require('node-forge');
  const keys = pki.rsa.generateKeyPair(2048);
  const cert = pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01' + randomBytes(16).toString('hex');
  cert.validity.notBefore = new Date(Date.now() - 86400000);
  cert.validity.notAfter.setFullYear(new Date().getFullYear() + 5);
  const name = 'retail-pos.internal';
  cert.setSubject([{ name: 'commonName', value: name }]);
  cert.setIssuer(cert.subject.attributes);
  cert.setExtensions([{ name: 'subjectAltName', altNames: [{type: 2, value: name}] }]);
  cert.sign(keys.privateKey, md.sha256.create());
  const tls = { cert: pki.certificateToPem(cert), key: pki.privateKeyToPem(keys.privateKey) };
  writeFileSync(path, JSON.stringify(tls), { flag: 'wx', mode: 0o600 });
  return tls;
}

export function deviceRegistry(db, directory, handler, ensure, {port = 5443, host = '0.0.0.0'} = {}) {
  db.exec(`CREATE TABLE IF NOT EXISTS register_devices (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, branchId TEXT NOT NULL,
    invite TEXT UNIQUE, expires INTEGER, credential TEXT UNIQUE, lastSeen INTEGER
  );
  CREATE TABLE IF NOT EXISTS register_sharing (id INTEGER PRIMARY KEY);`);
  let listener, starting, fingerprint, failure;
  const enabled = () => Boolean(db.prepare('SELECT 1 FROM register_sharing').get());
  function start() {
    if (starting) return starting;
    if (listener?.listening) return Promise.resolve();
    starting = new Promise((resolve, reject) => {
      const tls = identity(join(directory, 'register-tls.json'));
      fingerprint = hash(new X509Certificate(tls.cert).raw);
      listener = createServer({ ...tls, minVersion: 'TLSv1.2', requestTimeout: 30000 }, handler);
      listener.once('error', reject);
      listener.listen(port, host, () => { failure = undefined; resolve(); });
    }).catch(() => {
      failure = 'Cannot start sharing. Check the register port and TLS key, then try again.';
    }).finally(() => { starting = undefined; });
    return starting;
  }
  function stop() {
    listener?.close();
    listener?.closeAllConnections();
    listener = undefined;
  }
  if (enabled()) void start();

  function list() {
    const devices = db.prepare('SELECT id,name,branchId,expires,lastSeen FROM register_devices ORDER BY rowid DESC').all();
    const addresses = Object.values(networkInterfaces()).flat()
      .filter(a => a && !a.internal && a.family === 'IPv4').map(a => a.address);
    return { devices, addresses, active: Boolean(listener?.listening), port: listener?.address()?.port ?? port, failure };
  }
  async function toggle(on) {
    if (on) {
      await start();
      ensure(listener?.listening, failure, 503);
      db.prepare('INSERT OR IGNORE INTO register_sharing VALUES(1)').run();
    } else {
      await starting;
      db.exec('DELETE FROM register_sharing');
      stop();
    }
    return list();
  }
  function manage(action, input, branches, audit) {
    if (action === 'listDevices') return list();
    if (action === 'revokeDevice') {
      ensure(db.prepare('DELETE FROM register_devices WHERE id=?').run(input?.id).changes, 'Device unavailable.');
      audit('Device revoked', input.id);
      return list();
    }
    const name = String(input?.name ?? '').trim();
    ensure(name && name.length <= 60, 'Enter a device name (up to 60 characters).');
    if (action === 'renameDevice') {
      ensure(db.prepare('UPDATE register_devices SET name=? WHERE id=?').run(name,input.id).changes, 'Device unavailable.');
      audit('Device renamed', name);
      return list();
    }
    ensure(listener?.listening && enabled(), 'Enable device connections first.');
    ensure(branches.some(b => b.active && b.id === input.branchId), 'Choose an active branch.');
    const address = String(input.address ?? '').trim().toLowerCase();
    ensure(/^[a-z0-9][a-z0-9.-]{0,252}$/.test(address), 'Enter the server IPv4 address or hostname without a port.');
    const invite = secret();
    const expires = Date.now() + 10 * 60000;
    db.prepare('INSERT INTO register_devices(id,name,branchId,invite,expires) VALUES(?,?,?,?,?)')
      .run(randomUUID(), name, input.branchId, hash(invite), expires);
    audit('Device invitation', name);
    return { ...list(), code: ['POS1',address,listener.address().port,fingerprint,invite].join(':'), expires };
  }
  function activate(invite) {
    ensure(enabled() && typeof invite === 'string' && invite.length === 43, 'Invalid activation code.', 403);
    const key = secret();
    const result = db.prepare(`UPDATE register_devices SET invite=NULL,expires=NULL,credential=?,lastSeen=?
      WHERE invite=? AND expires>?`).run(hash(key),Date.now(),hash(invite),Date.now());
    ensure(result.changes === 1, 'Code expired, revoked or already used. Ask the owner for a new code.', 403);
    return { key };
  }
  function authenticate(header) {
    const key = header?.match(/^Bearer ([\w-]{43})$/)?.[1];
    const device = key && db.prepare('SELECT id,branchId,lastSeen FROM register_devices WHERE credential=?').get(hash(key));
    ensure(device && enabled(), 'Device access revoked. Request a new code.', 410);
    if (Date.now() - device.lastSeen > 15000) {
      db.prepare('UPDATE register_devices SET lastSeen=? WHERE id=?').run(Date.now(),device.id);
    }
    return device;
  }
  return { manage, toggle, activate, authenticate, stop };
}
