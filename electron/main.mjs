import { app, BrowserWindow, dialog, Menu, safeStorage } from 'electron';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRegisterServer } from '../server/register-server.mjs';
import { dataDir, testStore } from '../server/store-directory.mjs';

let server;
if (testStore) {
  const profile = join(dataDir, 'desktop-profile');
  mkdirSync(profile, { recursive: true });
  app.setPath('userData', profile);
}

app.once('window-all-closed', () => app.quit());
app.once('will-quit', () => server?.close());

async function openRegister() {
  Menu.setApplicationMenu(null);
  let route = '/#/login';
  const path = join(dataDir, 'cashier-device.bin');
  const connection = existsSync(path) ? JSON.parse(safeStorage.decryptString(readFileSync(path))) : undefined;
  server = createRegisterServer({
    connection,
    saveConnection(value) {
      const bytes = safeStorage.encryptString(JSON.stringify(value));
      writeFileSync(path + '.tmp', bytes, { mode: 0o600 });
      renameSync(path + '.tmp', path);
    },
    onFirstRun: !testStore ? token => { route = '/#/owner-setup/' + token; } : undefined,
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    const port = testStore ? 0 : app.isPackaged ? 5174 : 5173;
    server.listen(Number(process.env.PORT || port), '127.0.0.1', resolve);
  });

  const origin = 'http://127.0.0.1:' + server.address().port;
  if (testStore) console.log('Retail POS desktop test store ready at ' + origin);
  const window = new BrowserWindow({
    frame: false,
    fullscreen: true,
    webPreferences: {
      preload: join(import.meta.dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  window.webContents.on('will-navigate', (event) => {
    if (new URL(event.url).origin !== origin) event.preventDefault();
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  await window.loadURL(origin + route);
  if (testStore) {
    window.setTitle('Retail POS — Test Store');
    window.on('page-title-updated', event => event.preventDefault());
  }
}

if ((testStore || app.isPackaged) && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [register] = BrowserWindow.getAllWindows();
    if (register?.isMinimized()) register.restore();
    register?.focus();
  });
  app.whenReady().then(openRegister).catch((error) => {
    console.error(error);
    dialog.showErrorBox('Could not open Retail POS', error.message);
    app.exit(1);
  });
}
