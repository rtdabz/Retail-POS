import { useState } from 'react';
import { Monitor, Store } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Textarea } from '../components/ui/FormField';

export function DeviceSetup({ revoked, onCreate }: { revoked: boolean; onCreate: () => void }) {
  const [connect, setConnect] = useState(revoked);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pair() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/pos', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'pairDevice', args: [code.trim()] }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      window.location.replace('/#/login');
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connection failed. Try again.');
      setBusy(false);
    }
  }

  return <main className="grid min-h-screen place-items-center bg-emerald-50 p-6">
    <section className="w-full max-w-lg space-y-5 rounded-2xl border border-emerald-100 bg-white p-8 shadow-sm">
      <p className="text-sm font-bold text-emerald-800">Retail POS</p>
      <h1 className="text-2xl font-bold text-zinc-900">{connect ? 'Connect a cashier device' : 'Set up this computer'}</h1>
      {connect ? <>
        <p className="text-sm leading-6 text-zinc-600">{revoked && 'This device was revoked. '}Ask the owner for a code from Settings → Devices. Only use a code from your business. After connecting, sign in with your cashier account.</p>
        <label className="block text-sm font-medium">Activation code
          <Textarea className="mt-2 font-mono" rows={4} placeholder="Paste the full code here" value={code} onChange={e => setCode(e.target.value)} />
        </label>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        <div className="flex gap-3">
          <Button variant="primary" disabled={!code.trim()} isLoading={busy} onClick={pair}>Connect device</Button>
          {!revoked && <Button disabled={busy} onClick={() => setConnect(false)}>Back</Button>}
        </div>
      </> : <>
        <p className="text-sm text-zinc-600">Already have a store? Connect this computer to use its products, prices and inventory.</p>
        <Button className="w-full" variant="primary" onClick={() => setConnect(true)}><Monitor size={18} />Connect to existing business</Button>
        <Button className="w-full" onClick={onCreate}><Store size={18} />Set up a new business</Button>
      </>}
    </section>
  </main>;
}
