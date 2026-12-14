import { useEffect, useState } from 'react';
import { usePosStore } from '../hooks/usePosStore';
import { authService } from '../services/authService';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardTitle } from '../components/ui/Card';
import { FormField, Input, Select } from '../components/ui/FormField';

interface Registry {
  devices: { id: string; name: string; branchId: string; lastSeen: number | null; expires: number | null }[];
  active: boolean;
  port: number;
  addresses: string[];
  failure?: string;
  code?: string;
  expires?: number;
}

async function deviceRequest(action: string, input?: unknown): Promise<Registry> {
  const binding = authService.getSession()?.binding;
  const response = await fetch('/api/pos', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, binding, args: input === undefined ? [] : [input] }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  if (!binding || authService.getSession()?.binding !== binding) throw new Error('Operator changed.');
  return data.result;
}

export function DeviceSettings() {
  const store = usePosStore();
  const branches = store.branches?.filter(b => b.active) ?? [];
  const [branchId, setBranch] = useState(store.branchId ?? 'main');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [registry, setRegistry] = useState<Registry>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string }>();

  async function run(action: string, input?: unknown) {
    setBusy(true);
    setError('');
    setCopied(false);
    try {
      const result = await deviceRequest(action, input);
      setRegistry(result);
      setEditing(undefined);
      setAddress(current => current || result.addresses[0] || '');
      if (result.code) setName('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update devices.');
    } finally { setBusy(false); }
  }
  useEffect(() => { void run('listDevices'); }, []);

  return <div className="space-y-4 lg:col-span-9">
    <Card><CardContent className="space-y-4">
      <CardTitle>Cashier devices</CardTitle>
      <p className="text-sm text-zinc-600">Keep this register running while cashiers work. Enabling connections opens TCP port {registry?.port ?? 5443} on all network adapters. Use a trusted network or VPN for other branches.</p>
      {authService.isTestStore() && <p className="text-sm text-amber-800">This is the test store. Devices connected here will use test records.</p>}
      {registry && <Button disabled={busy} variant={registry.active ? 'outline' : 'primary'} onClick={() => {
        if (!registry.active || window.confirm('Disconnect all cashiers until sharing is enabled again?')) {
          void run('setSharing', !registry.active);
        }
      }}>{registry.active ? 'Pause connections' : 'Enable connections'}</Button>}
      {(error || registry?.failure) && <p role="alert" className="text-sm text-rose-700">{error || registry?.failure}</p>}
      {registry?.active && <>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Device name" htmlFor="device-name">
            <Input id="device-name" maxLength={60} value={name} placeholder="Front counter" onChange={e => setName(e.target.value)} />
          </FormField>
          <FormField label="Branch" htmlFor="device-branch">
            <Select id="device-branch" value={branchId} onChange={e => setBranch(e.target.value)}>
              {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </FormField>
        </div>
        <FormField label="Register address" htmlFor="device-address" hint="Use this host’s LAN IPv4 address on the same Wi-Fi, or a stable VPN address or hostname reachable from the other branch.">
          <Input id="device-address" list="register-addresses" value={address} placeholder="192.168.1.10" onChange={e => setAddress(e.target.value)} />
          <datalist id="register-addresses">{registry.addresses.map(ip => <option key={ip} value={ip} />)}</datalist>
        </FormField>
        <Button variant="primary" disabled={busy || !name.trim() || !address.trim() || !branchId} onClick={() => run('inviteDevice',{name,address,branchId})}>Generate activation code</Button>
        {registry.code && registry.expires && <div className="space-y-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950">
          <p>Paste this private code on one cashier computer before {new Date(registry.expires).toLocaleTimeString()}. The cashier needs an account assigned to this branch.</p>
          <code className="block select-all break-all">{registry.code}</code>
          <Button size="sm" onClick={async () => {
            try { await navigator.clipboard.writeText(registry.code!); setCopied(true); }
            catch { setError('Select the code and copy it manually.'); }
          }}>{copied ? 'Copied' : 'Copy code'}</Button>
        </div>}
      </>}
    </CardContent></Card>
    <Card><CardContent className="space-y-3">
      <div className="flex items-center justify-between"><CardTitle>Registered devices and invitations</CardTitle>
        <Button size="sm" disabled={busy} onClick={() => run('listDevices')}>Refresh</Button>
      </div>
      {registry?.devices.length === 0 && <p className="text-sm text-zinc-500">No cashier devices yet.</p>}
      {registry?.devices.map(d => <div key={d.id} className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
        <div className="min-w-0 flex-1 text-sm">
          <p className="break-words font-semibold">{d.name} · {store.branches?.find(b => b.id === d.branchId)?.name ?? 'Unavailable branch'}</p>
          <p className="text-xs text-zinc-500">{d.expires ? d.expires > Date.now() ? 'Awaiting activation' : 'Invitation expired'
            : d.lastSeen && 'Last connected ' + new Date(d.lastSeen).toLocaleString()}</p>
        </div>
        {editing?.id === d.id ? <>
          <Input aria-label="New device name" className="max-w-48" maxLength={60} value={editing.name}
            onChange={e => setEditing({id:d.id,name:e.target.value})} />
          <Button size="sm" disabled={busy || !editing.name.trim()} onClick={() => run('renameDevice',editing)}>Save</Button>
          <Button size="sm" disabled={busy} onClick={() => setEditing(undefined)}>Cancel</Button>
        </> : <Button size="sm" disabled={busy} onClick={() => setEditing({id:d.id,name:d.name})}>Rename</Button>}
        <Button size="sm" disabled={busy} variant="danger" onClick={() => {
          if (window.confirm('Revoke access for ' + d.name + '? A new code will be required.')) void run('revokeDevice',{id:d.id});
        }}>Revoke</Button>
      </div>)}
    </CardContent></Card>
  </div>;
}
