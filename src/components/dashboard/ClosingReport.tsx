import { useAuth } from '../../hooks/useAuth';
import { useState } from 'react';
import { usePosStore } from '../../hooks/usePosStore';
import { posStore } from '../../services/workspace';
import { formatCurrency } from '../analytics';
import { Button } from '../ui/Button';
import { FormModal } from '../ui/modal';
import { FormField, Input } from '../ui/FormField';
import type { RegisterShift } from '../../types/pos';

export function ClosingReport() {
  const session = useAuth();
  const { shifts = [], audit = [], transactions } = usePosStore();
  const [closing, setClosing] = useState<RegisterShift>();
  const [count, setCount] = useState('');
  const [date, setDate] = useState(() => new Date().toLocaleDateString('sv-SE'));
  const rows = shifts.filter(s => !s.closed || new Date(s.closed).toLocaleDateString('sv-SE') === date);
  const untracked = transactions.filter(tx => tx.paymentMethod === 'Cash').reduce((total, tx) => {
    const sale = tx.soldAt && !tx.shiftId && new Date(tx.soldAt).toLocaleDateString('sv-SE') === date;
    const refund = tx.refundedAt && !tx.refundShiftId && new Date(tx.refundedAt).toLocaleDateString('sv-SE') === date;
    const paidBack = tx.returns?.filter(r => !r.shiftId && new Date(r.at).toLocaleDateString('sv-SE') === date)
      .reduce((sum,r)=>sum+r.amount,0) ?? (refund ? tx.amount : 0);
    return total + (sale ? tx.amount : 0) - paidBack;
  }, 0);
  const variance = rows.reduce((sum, s) => sum + (s.variance ?? 0), 0);
  return <div className="space-y-4 text-sm">
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Daily cash closing</h2>
        <input aria-label="Closing date" type="date" value={date} onChange={e => setDate(e.target.value)} />
      </div>
      <p className="text-sm text-amber-800">Net cash outside shifts · {formatCurrency(untracked)}</p>
      <p>Closed shift variance · <strong>{formatCurrency(variance)}</strong></p>
      <p className="text-xs text-slate-600">All open shifts and shifts closed on the selected date. Includes cash sales and refunds recorded during each shift.</p>
      <div className="overflow-auto"><table className="w-full whitespace-nowrap text-left tabular-nums">
        <thead><tr>{['Operator','Drawer','Opened','Opening','Net cash','Expected','Counted','Variance','Closed'].map(label =>
          <th className="p-2 text-xs text-slate-500" key={label}>{label}</th>)}</tr></thead>
        <tbody>{rows.map(s => <tr key={s.id} className="border-t border-slate-100">
          <td className="p-2">{s.name}</td><td className="p-2">{s.register}</td>
          <td className="p-2">{new Date(s.opened).toLocaleString()}</td>
          {[s.opening,s.cash,s.opening+s.cash,s.counted,s.variance].map((n,i) =>
            <td key={i} className="p-2">{n === undefined ? '—' : formatCurrency(n)}</td>)}
          <td className="p-2">{s.closed ? new Date(s.closed).toLocaleTimeString() :
            session?.role !== 'Owner' && session?.userId !== s.userId ? 'Open' :
            <Button size="sm" onClick={() => { setClosing(s); setCount(''); }}>Close shift</Button>}</td>
        </tr>)}</tbody>
      </table></div>
      {!rows.length && <p>No shifts for this date.</p>}
    </section>
    {session?.role === 'Owner' && <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-3 font-semibold">Activity log · latest 100 events</h2>
      {audit.map((event,i) => <div key={i} className="flex flex-wrap justify-between gap-2 border-t border-slate-100 py-2">
        <span>{new Date(event.at).toLocaleString()} · {event.actor}</span>
        <span>{event.action.replace(/([a-z])([A-Z])/g, '$1 $2')} · {event.detail}</span>
      </div>)}
    </section>}
    <FormModal open={!!closing} onClose={() => setClosing(undefined)} title={'Close shift · ' + closing?.name}
      submitLabel="Close shift" submitDisabled={!count} onSubmit={async () => {
        await posStore.closeShift(Number(count), closing?.id);
        setClosing(undefined);
      }}>
      <FormField label="Counted cash (₱)" htmlFor="owner-count">
        <Input id="owner-count" type="number" min="0" step="0.01" value={count} onChange={e => setCount(e.target.value)} />
      </FormField>
      {closing && count && <p>Variance · {formatCurrency(Number(count) - closing.opening - closing.cash)}</p>}
    </FormModal>
  </div>;
}
