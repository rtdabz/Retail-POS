import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { authService } from './services/authService';

const root = createRoot(document.getElementById('root')!);
async function start() {
  try {
    await authService.refresh();
    root.render(<StrictMode><App /></StrictMode>);
  } catch {
    root.render(<main className="mx-auto max-w-md p-10">
      <h1 className="text-lg font-semibold">Register unavailable</h1>
      <p className="my-4">Check that the local POS server is running on this computer.</p>
      <button className="rounded-lg bg-emerald-800 px-4 py-2 text-white" onClick={start}>Retry</button>
    </main>);
  }
}
void start();
