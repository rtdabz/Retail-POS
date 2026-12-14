import { createServer } from 'node:http';
import { existsSync, readFile } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extname, join } from 'node:path';
import { createApi } from './api.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const mime = { '.css':'text/css', '.js':'text/javascript', '.html':'text/html', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };

export function createRegisterServer({ onFirstRun, connection, saveConnection, directory, network } = {}) {
  if (!existsSync(join(dist, 'index.html'))) throw new Error('Run npm run build first.');

  const api = createApi(directory, undefined, { connection, saveConnection, network });
  if (!connection && onFirstRun && api.needsSetup()) onFirstRun(api.issueOwnerLink());
  const server = createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    api.middleware(req, res, () => {
      const path = req.url.split('?')[0];
      const file = ['/', '/app', '/login', '/index.html'].includes(path) ? 'index.html'
        : /^\/assets\/[a-zA-Z0-9_.-]+$/.test(path) ? path.slice(1) : '';
      if (req.method !== 'GET' || !mime[extname(file)]) return res.writeHead(404).end();
      readFile(join(dist, file), (error, bytes) => {
        if (error) return res.writeHead(404).end();
        res.setHeader('Content-Type', mime[extname(file)]);
        res.end(bytes);
      });
    });
  });
  server.once('close', api.close);
  return server;
}
