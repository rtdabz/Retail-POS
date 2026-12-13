import { useEffect, useState } from 'react';
import { Button } from '../components/ui/Button';
import { posStore, type InventorySummary } from '../services/workspace';
import type { BranchOption } from '../types/branches';

function download(text: string, filename: string, type: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], {type}));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function ConsolidatedInventory({branches}: {branches: BranchOption[]}) {
  const [rows, setRows] = useState<InventorySummary[]>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState(false);
  const [scope, setScope] = useState('');
  useEffect(() => {
    let active = true;
    setError(false);
    setRows(undefined);
    posStore.consolidatedInventory().then(result => {
      if (active) setRows(result);
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [revision]);

  const shown = branches.filter(b => !scope || b.id === scope);
  const headers = ['Product', 'SKU', 'Unit', ...shown.map(b=>b.code), 'All on hand', 'In transit'];
  function exportCsv() {
    const values = (rows ?? []).map(r=>[r.name,r.sku,r.unit,...shown.map(b=>r.balances[b.id]?.quantity ?? 'Not assigned'),r.total,r.inTransit]);
    const csv = [headers,...values].map(line=>line.map(value=>{
      const safe = String(value).replace(/^[\s]*[=+@-]/, "'$&").replaceAll('"','""');
      return '"' + safe + '"';
    }).join(',')).join('\r\n');
    download('\uFEFF'+csv,'branch-inventory.csv','text/csv;charset=utf-8');
  }

  return <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-4">
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="mr-auto font-semibold">Inventory across branches</h2>
      <select aria-label="Branch columns" className="rounded-lg border p-2 text-sm" value={scope} onChange={e=>setScope(e.target.value)}>
        <option value="">All branches</option>
        {branches.map(b=><option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
      </select>
      <Button variant="outline" onClick={()=>setRevision(n=>n+1)}>Refresh</Button>
      <Button disabled={!rows?.length} onClick={exportCsv}>Export CSV</Button>
      <Button variant="ghost" onClick={async ()=>{
        try {
          download(JSON.stringify(await posStore.legacyHistory(),null,2),'unassigned-history.json','application/json');
        } catch { /* workspace displays the request error */ }
      }}>Export unassigned history</Button>
    </div>
    <p className="text-sm text-zinc-600">Totals include inactive locations and archived products. In-transit stock is shown separately. Branch selection changes the visible columns only.</p>
    {error ? <p role="alert">Unable to load inventory. Refresh to try again.</p> : !rows ? <p>Loading inventory…</p> :
      !rows.length ? <p>No products yet.</p> : <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-right text-sm">
        <thead><tr>{headers.map((h,i)=><th key={i} className="p-3 first:text-left">{h}</th>)}</tr></thead>
        <tbody>{rows.map(r=><tr key={r.id} className="border-t border-zinc-100">
          <th className="p-3 text-left">{r.name}{r.inactive && ' (inactive)'}</th>
          <td className="p-3">{r.sku}</td><td className="p-3">{r.unit}</td>
          {shown.map(b=>{
            const stock = r.balances[b.id];
            if (!stock) return <td key={b.id} className="p-3 text-zinc-500">Not assigned</td>;
            return <td key={b.id} className="p-3 tabular-nums">{stock.quantity}
              {stock.quantity <= stock.threshold && <span className="ml-2 text-xs text-amber-800">{stock.quantity ? 'Low' : 'Out'}</span>}
            </td>;
          })}
          <td className="p-3 font-semibold">{r.total}</td><td className="p-3">{r.inTransit}</td>
        </tr>)}</tbody>
      </table>
    </div>}
  </section>;
}
