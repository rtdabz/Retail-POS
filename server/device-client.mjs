import { request } from 'node:https';
import { connect } from 'node:tls';
import { createHash, X509Certificate } from 'node:crypto';

const servername = 'retail-pos.internal';
const error = (message, status = 400) => Object.assign(new Error(message), { status });

// Fetch only the public certificate. Send no code, password or store data on this socket.
// Trust it only if its SHA-256 fingerprint matches the owner's private invitation.
function readCertificate(host, port, fingerprint) {
  return new Promise((resolve, reject) => {
    const socket = connect({ host, port, servername, rejectUnauthorized: false }, () => {
      const { raw } = socket.getPeerCertificate();
      socket.destroy();
      if (!raw || createHash('sha256').update(raw).digest('base64url') !== fingerprint) {
        return reject(error('Server identity mismatch. Verify the code with the owner.'));
      }
      resolve(new X509Certificate(raw).toString());
    });
    socket.setTimeout(8000, () => socket.destroy(new Error('Timeout')));
    socket.once('error', () => reject(error('Cannot reach the register. Check the address and network.', 503)));
  });
}

export function forward(connection, body, session) {
  const { host, port, ca, key } = connection;
  return new Promise((resolve, reject) => {
    const failed = () => reject(error('Register unavailable. Check the network and make sure the host is running.', 503));
    const headers = { 'Content-Type': 'application/json' };
    if (key) headers.Authorization = 'Bearer ' + key;
    if (session) headers.Cookie = 'rf_session=' + session;
    const req = request({ host, port, ca, servername, agent: false, path: '/api/pos', method: 'POST', headers },
      async res => {
        try {
          let text = '';
          res.setEncoding('utf8');
          for await (const chunk of res) text += chunk;
          resolve({ status: res.statusCode, data: JSON.parse(text), cookie: res.headers['set-cookie'] });
        } catch { failed(); }
      });
    req.setTimeout(30000, () => req.destroy());
    req.once('error', failed);
    req.end(JSON.stringify(body));
  });
}

export async function pairDevice(code) {
  const parts = typeof code === 'string' && code.trim().match(/^POS1:([a-z0-9][a-z0-9.-]{0,252}):(\d{1,5}):([\w-]{43}):([\w-]{43})$/);
  if (!parts || +parts[2] < 1 || +parts[2] > 65535) throw error('Paste the full activation code from the owner.');
  const [, host, value, fingerprint, invite] = parts;
  const port = Number(value);
  const ca = await readCertificate(host, port, fingerprint);
  const { status, data } = await forward({ host, port, ca }, { action: 'activateDevice', args: [invite] });
  if (status !== 200 || !/^[\w-]{43}$/.test(data.key)) throw error(data.error || 'Could not activate device.', status === 403 ? 403 : 400);
  return { host, port, ca, key: data.key };
}
