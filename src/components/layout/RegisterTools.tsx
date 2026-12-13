import { useState } from 'react';
import { KeyRound, LockKeyhole, Wallet } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { usePosStore } from '../../hooks/usePosStore';
import { authService, posStore } from '../../services/workspace';
import { FormModal } from '../ui/modal';
import { FormField, Input } from '../ui/FormField';
import { formatCurrency } from '../analytics';

export function RegisterTools() {
  const session = useAuth();
  const { shifts = [] } = usePosStore();
  const shift = shifts.find(s => !s.closed && s.userId === session?.userId);
  const [panel, setPanel] = useState<'credentials' | 'shift'>();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const close = () => {
    setPanel(undefined);
    setCurrent('');
    setPassword('');
    setPin('');
  };
  return <>
    <button className="flex h-10 items-center gap-1 rounded-lg border border-slate-200 px-2 text-xs font-medium"
      aria-label="Cash shift" title="Cash shift" onClick={() => setPanel('shift')}>
      <Wallet className="size-4" /><span className="hidden lg:inline">{shift ? 'Close shift' : 'Open shift'}</span>
    </button>
    <button aria-label="Change password" title="Change password" onClick={() => setPanel('credentials')}
      className="rounded-md p-1 hover:bg-slate-100"><KeyRound className="size-4" /></button>
    <button aria-label="Lock register" title="Lock register" className="rounded-md p-1 hover:bg-slate-100"
      onClick={async () => {
        try { await authService.signOut(); } catch { return; }
        window.location.hash = '/login';
      }}><LockKeyhole className="size-4" /></button>

    {panel === 'shift' && <CashShiftModal close={close} />}
    <FormModal open={panel === 'credentials'} onClose={close} title="Change password"
      submitLabel="Update credentials" onSubmit={async () => {
        await posStore.changeSecrets(current,password,pin);
        close();
      }}>
      <FormField label="Current password" htmlFor="current-password">
        <Input type="password" autoComplete="current-password" id="current-password" value={current} onChange={e => setCurrent(e.target.value)} />
      </FormField>
      <FormField label="New password" htmlFor="new-password" hint="At least 12 characters">
        <Input type="password" autoComplete="new-password" id="new-password" value={password} onChange={e => setPassword(e.target.value)} />
      </FormField>
      {session?.role === 'Owner' && <FormField label="New six-digit approval PIN" htmlFor="new-pin" hint="Leave blank to keep the current PIN">
        <Input type="password" autoComplete="off" id="new-pin" inputMode="numeric" maxLength={6} value={pin} onChange={e => setPin(e.target.value)} />
      </FormField>}
    </FormModal>
  </>;
}

export function CashShiftModal({ close }: { close: () => void }) {
  const session = useAuth();
  const { shifts = [] } = usePosStore();
  const shift = shifts.find(s => !s.closed && s.userId === session?.userId);
  const [cash, setCash] = useState('');
  const expected = shift ? shift.opening + shift.cash : 0;
  return (
    <FormModal open onClose={close}
      title={shift ? 'Close cash shift' : 'Open cash shift'}
      description={session?.assignedRegister + ' · ' + session?.name}
      submitLabel={shift ? 'Close shift' : 'Open shift'} submitDisabled={!cash || Number(cash) < 0}
      onSubmit={async () => {
        if (shift) await posStore.closeShift(Number(cash));
        else await posStore.openShift(Number(cash));
        close();
      }}>
      {shift ? <div className="space-y-2 text-sm tabular-nums">
        <p>Opening float · {formatCurrency(shift.opening)}</p>
        <p>Cash sales less cash refunds · {formatCurrency(shift.cash)}</p>
        <strong>Expected in drawer · {formatCurrency(expected)}</strong>
      </div> : <p className="text-sm">Open before taking cash. Only cash sales and cash refunds while this shift is open are included. Locking the register keeps the shift open.</p>}
      <FormField htmlFor="cash-count" label={shift ? 'Counted cash (₱)' : 'Opening float (₱)'}>
        <Input id="cash-count" type="number" step="0.01" min="0" value={cash} onChange={e => setCash(e.target.value)} />
      </FormField>
      {shift && cash && <p role="status">Variance · {formatCurrency(Number(cash) - expected)}</p>}
    </FormModal>
  );
}
