import { allowsFractions } from '../data/units';
import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { FormModal } from '../components/ui/modal';
import { Button } from '../components/ui/Button';
import type { Branch, BranchSaveInput, TransferInput } from '../types/branches';
import type { Product, StaffUser } from '../types/pos';

const field = 'block w-full mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-green-700';

interface FormProps<T> {
  onClose: () => void;
  onSave: (input: T) => Promise<void>;
}

export function BranchForm({ branch, users, onClose, onSave }: FormProps<BranchSaveInput> & {
  branch?: Branch;
  users: StaffUser[];
}) {
  const owner = users.find(u => u.role === 'Owner');
  const managers = users.filter(u => u.role === 'Branch Manager' && u.status === 'Active' &&
    (!branch || !u.pausedBranchIds?.includes(branch.id)));
  const [managerId, setManager] = useState(branch
    ? users.find(u => u.id === branch.managerId && u.role !== 'Cashier')?.id ?? ''
    : owner?.id ?? '');
  const creatingManager = managerId === 'new-manager';
  const [employees, setEmployees] = useState(branch?.employeeIds ?? []);
  const [accessOpen, setAccessOpen] = useState(false);
  const [query, setQuery] = useState('');
  const accessId = useId();
  const accessField = useRef<HTMLFieldSetElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const staff = users.filter(u => u.role !== 'Owner');
  const matches = staff.filter(u => [u.name, u.email, u.role].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  // Keep the automatic grant separate so changing the selection does not leave extra access.
  const assigned = (id: string) => employees.includes(id) || id === managerId;
  const selected = staff.filter(u => assigned(u.id));
  const closeAccess = () => {
    setAccessOpen(false);
    setQuery('');
  };
  useEffect(() => {
    if (!accessOpen) return;
    const outside = (event: PointerEvent) => {
      if (!accessField.current?.contains(event.target as Node)) closeAccess();
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [accessOpen]);
  return (
    <FormModal open closeOnEscape={!accessOpen} title={branch ? 'Edit branch' : 'Create branch'}
      description={branch ? undefined : 'New branches start without products. Add products from the catalog or receive a stock transfer after setup.'}
      onClose={onClose}
      submitLabel={creatingManager ? (branch ? 'Save and create manager' : 'Create branch and manager') : branch ? 'Save changes' : 'Create branch'} onSubmit={async event => {
        if (!event.currentTarget.reportValidity()) return;
        const data = new FormData(event.currentTarget);
        if (creatingManager && !data.has('active')) throw new Error('Select Active branch to create a manager, or choose the Owner as contact.');
        const value = (key: string) => String(data.get(key) ?? '').trim();
        await onSave({
          id: branch?.id, name: value('name'), code: value('code'), address: value('address'),
          contact: value('contact'), active: data.has('active'),
          managerId: creatingManager ? '' : managerId,
          newManager: creatingManager ? {
            name: value('managerName'), email: value('managerEmail'),
            password: String(data.get('managerPassword') ?? ''),
          } : undefined,
          employeeIds: selected.map(u => u.id),
        });
      }}>
      <div className="grid gap-3 text-sm text-slate-700 sm:grid-cols-2">
        <label>Branch name<input className={field} required name="name" maxLength={100} defaultValue={branch?.name} /></label>
        <label>Branch code<input className={field} required name="code" placeholder="NORTH-01" pattern="[A-Za-z0-9_\-]{1,24}" defaultValue={branch?.code} /></label>
        <label className="sm:col-span-2">Complete address<textarea className={field} required name="address" maxLength={300} defaultValue={branch?.address} /></label>
        <label>Contact number<input className={field} required type="tel" name="contact" maxLength={40} defaultValue={branch?.contact} /></label>
        <label>Branch contact<select className={field} required value={managerId} onChange={e => setManager(e.target.value)}>
          <option value="" disabled>Select the Owner or a manager</option>
          {owner && <option value={owner.id}>{owner.name} (Owner)</option>}
          <option value="new-manager">+ Create new manager</option>
          {managers.map(u => <option key={u.id} value={u.id}>{u.name} (Branch Manager)</option>)}
        </select></label>
        {creatingManager ? (
          <fieldset className="grid min-w-0 gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 sm:col-span-2">
            <legend className="px-1 font-semibold">New Branch Manager</legend>
            <p className="text-xs text-emerald-950">Saving creates a manager with POS access to this branch only. Keep the branch active for sign-in.</p>
            <label>Full name<input className={field} required name="managerName" autoComplete="off" /></label>
            <label>Email<input className={field} required type="email" name="managerEmail" autoComplete="off" /></label>
            <label>Password (at least 12 characters)
              <input className={field} required type="password" name="managerPassword" minLength={12} maxLength={256} autoComplete="new-password" />
            </label>
          </fieldset>
        ) : <p className="sm:col-span-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-950">
          {managerId && managerId !== owner?.id
            ? 'Saving assigns this manager to the branch with management and POS access. Other branch assignments stay unchanged.'
            : 'You can save with the Owner as contact. Add a Branch Manager later in Staff & permissions and select this branch.'}
        </p>}
        <fieldset ref={accessField} className="min-w-0 sm:col-span-2"
          onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) closeAccess(); }}
          onKeyDown={e => {
            if (accessOpen && e.key === 'Escape') {
              e.preventDefault();
              closeAccess();
              trigger.current?.focus();
            }
          }}>
          <legend className="font-semibold">{creatingManager ? 'Additional employees (optional)' : 'Employee access (optional)'}</legend>
          <button type="button" ref={trigger} aria-expanded={accessOpen} aria-controls={accessId}
            disabled={!staff.length} onClick={() => accessOpen ? closeAccess() : setAccessOpen(true)}
            className="mt-1 flex w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left focus-visible:outline-green-700 disabled:text-slate-500">
            <span className="truncate">{!staff.length ? 'No staff accounts yet' : !selected.length ? 'Select employees' :
              selected.length === 1 ? selected[0].name : selected.length + ' employees selected'}</span>
            <ChevronDown aria-hidden="true" size={16} className={accessOpen ? 'rotate-180' : ''} />
          </button>
          {accessOpen && <div id={accessId} className="mt-1 rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
            {staff.length > 6 && <input type="search" aria-label="Search employees" placeholder="Search name, email or role"
              className="mb-1 w-full rounded-md border border-slate-200 px-2 py-1.5" value={query}
              onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />}
            <div className="max-h-44 overflow-y-auto">
              {!matches.length && <p className="p-2 text-xs text-slate-500">No matching employees.</p>}
              {matches.map(u => (
                <label key={u.id} className="flex items-center gap-2 rounded-md px-2 py-2 hover:bg-slate-50 has-checked:bg-emerald-50">
                  <input type="checkbox" className="accent-emerald-700" disabled={managerId === u.id} checked={assigned(u.id)}
                    onChange={e => setEmployees(e.target.checked ? [...employees, u.id] : employees.filter(id => id !== u.id))} />
                  <span className="min-w-0 flex-1 break-words">{u.name}
                    {managerId === u.id && <span className="block text-xs text-emerald-800">Included as branch contact</span>}
                    {u.status === 'Inactive' && ' (inactive)'}
                  </span>
                  <span className="text-xs text-slate-500">{u.role}</span>
                </label>
              ))}
            </div>
          </div>}
          <p className="mt-1 text-xs text-slate-500">Select one or more employees. The Owner always has access.</p>
        </fieldset>
        <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={branch?.active ?? true} />Active branch</label>
      </div>
    </FormModal>
  );
}

export function TransferForm({ source, destinations, products, onClose, onSave }: FormProps<TransferInput> & {
  source: Branch;
  destinations: Branch[];
  products: Product[];
}) {
  const [requestId] = useState(() => crypto.randomUUID());
  const [lines, setLines] = useState(['']);
  const available = products.filter(p => p.active && p.stockKg > 0);
  return (
    <FormModal open title="Transfer stock" description={`Stock leaves ${source.name} immediately. Confirm receipt at the destination.`}
      onClose={onClose} submitLabel="Dispatch stock" submitDisabled={!available.length} onSubmit={async event => {
        if (!event.currentTarget.reportValidity()) return;
        const data = new FormData(event.currentTarget);
        await onSave({ requestId, sourceId: source.id, destinationId: String(data.get('destination')),
          lines: lines.map((productId, i) => ({ productId, quantity: Number(data.get('qty-' + i)) })) });
      }}>
      <label className="text-sm">Destination<select className={field} name="destination" required defaultValue="">
        <option value="">Select branch</option>
        {destinations.map(b => <option value={b.id} key={b.id}>{b.name} · {b.code}</option>)}
      </select></label>
      {!available.length ? <p>No products in stock.</p> : lines.map((id, i) => {
        const product = available.find(p => p.id === id);
        const step = product && allowsFractions(product.retailUnit) ? 0.01 : 1;
        return (
          <div key={id || 'new-line'} className="flex items-end gap-2 text-sm">
            <label className="min-w-0 flex-1">Product<select required className={field} value={id}
              onChange={e => setLines(lines.map((v, index) => index === i ? e.target.value : v))}>
              <option value="">Select product</option>
              {available.map(p => <option key={p.id} value={p.id} disabled={p.id !== id && lines.includes(p.id)}>
                {p.sku} · {p.name} ({p.stockKg} {p.retailUnit})
              </option>)}
            </select></label>
            <label className="w-24">Qty {product?.retailUnit}<input className={field} name={'qty-' + i} required type="number" min={step} step={step} max={product?.stockKg} /></label>
            {lines.length > 1 && <Button aria-label="Remove product" onClick={() => setLines(lines.filter((_, index) => index !== i))}>×</Button>}
          </div>
        );
      })}
      <Button size="sm" disabled={lines.length >= available.length || lines.includes('')} onClick={() => setLines([...lines, ''])}>Add product</Button>
    </FormModal>
  );
}
