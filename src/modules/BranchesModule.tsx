import { authService } from '../services/authService';
import { useState } from 'react';
import { ArrowRightLeft, Plus } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { FormModal } from '../components/ui/modal';
import { usePosStore } from '../hooks/usePosStore';
import { posStore } from '../services/workspace';
import type { Branch, StockTransfer } from '../types/branches';
import type { ModuleProps } from './moduleRegistry';
import { BranchForm, TransferForm } from './BranchForms';

export default function BranchesModule({ onNavigate, onNotify }: ModuleProps & { onNotify: (message: string) => void }) {
  const owner = authService.getSession()?.role === 'Owner';
  const store = usePosStore();
  const branches = store.branches ?? [];
  const current = branches.find(b => b.id === store.branchId);
  const destinations = branches.filter(b => b.active && b.id !== current?.id);
  const [editing, edit] = useState<Branch | 'new'>();
  const [sending, send] = useState(false);
  const [receipt, receive] = useState<StockTransfer>();
  const [switching, setSwitching] = useState('');
  const label = (id: string) => branches.find(b => b.id === id)?.code;
  const lines = (t: StockTransfer) => t.lines.map(l => l.name + ' × ' + l.quantity + ' ' + l.unit).join(', ');

  if (!current) return <p role="alert">Branch records unavailable. Refresh the register.</p>;

  return (
    <div className="space-y-5 text-sm text-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Business locations</h2>
          <p className="text-slate-500">{branches.filter(b => b.active).length} active of {branches.length} registered</p>
        </div>
        {owner && <Button variant="primary" onClick={() => edit('new')}><Plus size={16} />New branch</Button>}
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {branches.map(b => (
          <article key={b.id} className={`flex min-w-0 flex-col gap-2 rounded-xl border bg-white p-4 ${b.id === current.id ? 'border-green-600' : 'border-slate-200'}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 break-words">
                <span className="text-xs font-medium text-slate-500">{b.code}{b.id === current.id && ' · Current'}</span>
                <h3 className="font-semibold">{b.name}</h3>
              </div>
              <span className={`rounded-full px-2 py-1 text-xs font-medium ${b.active ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600'}`}>
                {b.active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <p className="flex-1 break-words text-slate-600">{b.address || 'Address pending'}<br />{b.contact || 'Contact pending'}</p>
            {owner && <p className="text-xs text-slate-500">
              Branch managers &middot; {store.users.filter(u => u.role === 'Branch Manager' && u.status === 'Active' &&
                b.employeeIds.includes(u.id) && !u.pausedBranchIds?.includes(b.id)).map(u => u.name).join(', ') || 'None assigned'}<br />
              Branch contact · {store.users.find(u => u.id === b.managerId)?.name ?? 'Unassigned'}<br />
              {b.employeeIds.length} employees · Created {new Date(b.createdAt).toLocaleDateString()}</p>}
            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              {owner && <Button size="sm" onClick={() => edit(b)}>Edit</Button>}
              {current.id === b.id ? <>
                <Button size="sm" variant="secondary" onClick={() => onNavigate('sales-history')}>Sales</Button>
                <Button size="sm" variant="secondary" onClick={() => onNavigate('inventory')}>Inventory</Button>
              </> : <Button size="sm" variant="secondary" isLoading={switching === b.id} disabled={!!switching}
                onClick={async () => {
                  setSwitching(b.id);
                  try { await posStore.switchBranch(b.id); onNotify('Viewing ' + b.name); }
                  catch { /* Workspace displays the error. */ }
                  finally { setSwitching(''); }
                }}>{b.active ? 'Switch branch' : 'View history'}</Button>}
            </div>
          </article>
        ))}
      </div>
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 p-4">
          <h2 className="font-semibold">Stock transfers · {current.name}</h2>
          <Button size="sm" disabled={!current.active || !destinations.length} onClick={() => send(true)}>
            <ArrowRightLeft size={14} />Transfer stock
          </Button>
        </div>
        {!store.transfers?.length && <p className="px-4 pb-4 text-slate-500">
          {destinations.length ? 'No transfers recorded for this branch.' : 'Activate a second location to transfer stock.'}
        </p>}
        {store.transfers?.map(t => (
          <div key={t.id} className="flex flex-wrap items-center gap-3 border-t border-slate-100 px-4 py-3">
            <div className="min-w-48 flex-1 break-words">
              <strong>{label(t.sourceId)} → {label(t.destinationId)}</strong>
              <p>{lines(t)}</p>
              <p className="text-xs text-slate-500">Sent {new Date(t.sentAt).toLocaleString()}
                {t.receivedAt && ' · Received ' + new Date(t.receivedAt).toLocaleString()}</p>
            </div>
            <span className={t.receivedAt ? 'text-green-800' : 'text-amber-800'}>{t.status}</span>
            {!t.receivedAt && t.destinationId === current.id && <Button size="sm" onClick={() => receive(t)}>Receive</Button>}
          </div>
        ))}
      </section>
      {editing && <BranchForm branch={editing === 'new' ? undefined : editing} users={store.users}
        onClose={() => edit(undefined)} onSave={async input => {
          await posStore.saveBranch(input);
          edit(undefined);
          onNotify(input.newManager ? 'Branch saved and manager account created.' : 'Branch saved.');
        }} />}
      {sending && <TransferForm source={current} destinations={destinations} products={store.products}
        onClose={() => send(false)} onSave={async input => {
          await posStore.sendTransfer(input);
          send(false);
          onNotify('Stock dispatched.');
        }} />}
      {receipt && <FormModal open title={'Confirm delivery to ' + current.name} submitLabel="Confirm receipt"
        onClose={() => receive(undefined)} onSubmit={async () => {
          await posStore.receiveTransfer(receipt.id);
          receive(undefined);
          onNotify('Stock received.');
        }}>
        <p>Confirm that all items from {label(receipt.sourceId)} arrived in full.</p>
        <p>{lines(receipt)}</p>
      </FormModal>}
    </div>
  );
}
