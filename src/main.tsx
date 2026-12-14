import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { DeviceSetup } from './pages/DeviceSetup';
import './index.css';
import { authService } from './services/authService';

const root = createRoot(document.getElementById('root')!);
const openApp = () => root.render(<StrictMode><App /></StrictMode>);
let revoked = false;
window.addEventListener('device-revoked', () => {
  revoked = true;
  root.render(<DeviceSetup revoked onCreate={openApp} />);
});
async function start() {
  try {
    await authService.refresh();
    if ('retailPosDesktop' in window && authService.needsSetup() && location.hash.startsWith('#/owner-setup/')) {
      root.render(<DeviceSetup revoked={false} onCreate={openApp} />);
    } else openApp();
  } catch {
    if (revoked) return;
    root.render(<main className="mx-auto max-w-md p-10">
      <h1 className="text-lg font-semibold">Register unavailable</h1>
      <p className="my-4">Check the connection and make sure the register hosting your store is running.</p>
      <button className="rounded-lg bg-emerald-800 px-4 py-2 text-white" onClick={start}>Retry</button>
    </main>);
  }
}
void start();
