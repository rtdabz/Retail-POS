import { ChevronDown, Store } from 'lucide-react';
import { useState } from 'react';
import { usePosStore } from '../../hooks/usePosStore';
import { posStore } from '../../services/workspace';

export function BranchSelector() {
  const store = usePosStore();
  const [switching, setSwitching] = useState(false);
  if (!store.branchOptions || store.branchOptions.length < 2) return null;

  return (
    <label className="relative flex h-10 w-48 max-w-full shrink-0 items-center rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-950 transition-colors hover:bg-emerald-100 focus-within:ring-2 focus-within:ring-emerald-600">
      <Store aria-hidden="true" className="pointer-events-none absolute left-3 size-5 text-emerald-700" />
      <span className="pointer-events-none absolute left-10 top-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
        {switching ? 'Switching...' : 'Active branch'}
      </span>
      <select aria-label="Active branch" disabled={switching}
        title="Switch branch"
        className="h-full w-full cursor-pointer appearance-none truncate rounded-lg bg-transparent pl-10 pr-9 pt-3.5 text-sm font-semibold outline-none disabled:cursor-not-allowed disabled:opacity-60"
        value={store.branchId} onChange={async e => {
          setSwitching(true);
          try { await posStore.switchBranch(e.target.value); }
          catch { /* Workspace displays the error. */ }
          finally { setSwitching(false); }
        }}>
        {store.branchOptions?.map(b => <option key={b.id} value={b.id}>{b.code} · {b.name}{!b.active && ' (read only)'}</option>)}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 size-4 text-emerald-800" />
    </label>
  );
}
