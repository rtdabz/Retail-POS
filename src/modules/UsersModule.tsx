import { authService } from '../services/authService';
import { useRecordArchive } from '../components/ui/useRecordArchive';
import { EmptyRecords } from '../components/ui/EmptyRecords';
import { Plus, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { UsersSkeleton } from '../components/skeletons';
import { AsyncStateBoundary } from '../components/ui/AsyncStateBoundary';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { FormModal } from '../components/ui/modal';
import { FormField, Input, Select } from '../components/ui/FormField';
import { SearchInput } from '../components/ui/SearchInput';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { StatTile } from '../components/ui/StatTile';
import { useAsyncQuery } from '../hooks/useAsyncQuery';
import { usePosStore } from '../hooks/usePosStore';
import { fetchModuleBootstrap } from '../services/dashboardService';
import { posStore } from '../services/posStore';
import type { StaffRole } from '../types/pos';

interface UsersModuleProps {
  onNotify?: (message: string) => void;
}

type RoleFilter = 'All' | StaffRole;

const ROLE_PERMISSIONS: { role: StaffRole; summary: string; capabilities: string[] }[] = [
  {
    role: 'Owner',
    summary: 'Full store control, pricing, refunds, and system settings.',
    capabilities: ['POS Checkout & Refunds', 'Products & Pricing', 'Purchase Orders & Users'],
  },
  {
    role: 'Branch Manager',
    summary: 'POS, stock adjustments, authorized transfers, cashier access and reporting at every assigned branch. Owner approval still applies to restricted sales.',
    capabilities: ['POS checkout', 'Inventory & transfers', 'Branch staff & reports'],
  },
  {
    role: 'Cashier',
    summary: 'Own receipts and stock lookup. Owner approval required for credit, discounts and refunds.',
    capabilities: ['POS Checkout', 'Sales Receipts View', 'Walk-in & Wholesale Billing'],
  },
];

export default function UsersModule({ onNotify }: UsersModuleProps) {
  const owner = authService.getSession()?.role === 'Owner';
  const store = usePosStore();

  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'module-users',
    fetcher: (signal) => fetchModuleBootstrap('users', signal),
    keepPreviousData: true,
  });

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [deactivate, setDeactivate] = useState<(typeof store.users)[number] | null>(null);
  const [resetId, setResetId] = useState('');
  const [password, setPassword] = useState('');
  const [assignLater, setAssignLater] = useState(false);
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [editing, setEditing] = useState<(typeof store.users)[number]>();
  const [role, setRole] = useState<StaffRole>('Cashier');
  const assignments = (id: string) => store.branches?.filter(b =>
    owner ? b.employeeIds.includes(id) : b.id === store.branchId) ?? [];
  const conflicts = (id: string) => store.branches?.filter(b => b.managerId === id) ?? [];
  const [formError, setFormError] = useState<string | null>(null);

  const { archiveMenu, archiveAction } = useRecordArchive('users', message => {
    setSearch(''); setRoleFilter('All');
    onNotify?.(message);
  });

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.users.filter((u) => {
      if (roleFilter !== 'All' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.assignedRegister.toLowerCase().includes(q) ||
        store.branches?.some(b => (owner ? u.role === 'Owner' || b.employeeIds.includes(u.id) : b.id === store.branchId) &&
          (b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q)))
      );
    });
  }, [store.users, store.branches, search, roleFilter, owner, store.branchId]);

  const activeCount = store.users.filter((u) => u.status === 'Active').length;

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetId) {
      await posStore.resetCashierPassword(resetId, password);
      setPassword('');
      setResetId('');
      setModalOpen(false);
      onNotify?.('Password changed. The employee must sign in again.');
      return;
    }
    if (editing) {
      await posStore.updateStaffUser(editing.id, {role, branchIds});
      setModalOpen(false);
      onNotify?.('Access updated. The employee must sign in again.');
      return;
    }
    if (!name.trim() || !email.trim() || !email.includes('@')) {
      setFormError('Valid full name and email address are required.');
      return;
    }

    const user = await posStore.addStaffUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role, branchIds: assignLater ? [] : branchIds,
      status: 'Active',
    }, password);
    setPassword('');

    onNotify?.(assignLater
      ? `${user.name} is awaiting assignment. Select them in Branches when creating the location.`
      : `Added staff account for ${user.name} (${user.role}).`);
    setModalOpen(false);
    setName('');
    setEmail('');
    setFormError(null);
  };

  const openCreate = () => {
    setEditing(undefined);
    setAssignLater(false);
    setRole('Cashier');
    setBranchIds([]);
    setFormError(null);
    setModalOpen(true);
  };

  return (
    <AsyncStateBoundary
      status={status}
      skeleton={<UsersSkeleton />}
      error={error}
      onRetry={refetch}
      isRefetching={isRefetching}
      inlineRefetchBanner
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search staff name, email, or branch…"
            />
            <SegmentedControl
              options={[
                { id: 'All', label: 'All Roles' },
                { id: 'Owner', label: 'Owner' },
                { id: 'Branch Manager', label: 'Manager' },
                { id: 'Cashier', label: 'Cashier' },
              ]}
              value={roleFilter}
              onChange={setRoleFilter}
              size="xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {owner && <>{archiveMenu}
            <Button
              variant="primary"
              size="sm"
              onClick={openCreate}
            >
              <Plus className="h-3.5 w-3.5" />
              Add staff
            </Button></>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile label="Total Staff Accounts" value={store.users.length} />
          <StatTile label="Active Accounts" value={activeCount} />
          <StatTile label="Configured Roles" value={ROLE_PERMISSIONS.length} />
        </div>

        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Staff &amp; Register Access</CardTitle>
              <CardDescription>Manage staff access by branch</CardDescription>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
                  <th className="py-2.5 pl-5 pr-3">User</th>
                  <th className="px-3 py-2.5">Primary Role</th>
                  <th className="px-3 py-2.5">Branch Assignments</th>
                  <th className="px-3 py-2.5">Additional Capabilities</th>
                  <th className="px-3 py-2.5">Account Status</th>
                  <th className="px-3 py-2.5 text-right">Last Active</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]/80 text-[13px]">
                {!filteredUsers.length && <tr><td colSpan={7}><EmptyRecords noun="staff accounts" filtered={store.users.length > 0} reset={() => { setSearch(''); setRoleFilter('All'); }} create={owner ? openCreate : undefined} action="Add staff" /></td></tr>}
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="transition-colors hover:bg-[#F0FDF4]">
                    <td className="py-3 pl-5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar initials={user.initials} size="sm" />
                        <div>
                          <div className="font-medium text-zinc-900">{user.name}</div>
                          <div className="text-[11px] text-zinc-500">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <Badge
                        variant={
                          user.role === 'Owner'
                            ? 'brand'
                            : 'neutral'
                        }
                      >
                        {user.role}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-xs text-zinc-700">
                      <div className="text-slate-500">{user.role === 'Owner' ? 'All branches' :
                        assignments(user.id).map(b => b.name + (user.pausedBranchIds?.includes(b.id) ? ' (paused)' : '')).join(', ') || 'No branch access'}</div>
                      {user.role === 'Branch Manager' && user.status === 'Active' && !assignments(user.id).length &&
                        <div className="text-xs text-amber-800">Awaiting assignment. Sign-in is blocked.</div>}
                      {user.role === 'Cashier' && conflicts(user.id).length > 0 &&
                        <div className="text-xs text-amber-800">Review former manager designation at {conflicts(user.id).map(b => b.name).join(', ')}</div>}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">
                      {user.role === 'Owner' ? 'All branches & settings' : user.role === 'Branch Manager' ? 'POS, stock, staff & reports' : 'Own receipts & stock lookup'}
                      {user.assignedRegister && user.role !== 'Owner' && <div>Fixed register · {user.assignedRegister}</div>}
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={user.status === 'Active' ? 'success' : 'neutral'} dot>
                        {user.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-right text-xs text-zinc-500">
                      {user.lastActive}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right">
                      {user.status === 'Active' && store.branchId &&
                        (user.role === 'Cashier' || (owner && user.role === 'Branch Manager' && user.pausedBranchIds?.includes(store.branchId))) &&
                        assignments(user.id).some(b => b.id === store.branchId && b.active) &&
                        <Button size="sm" variant="ghost" onClick={async () => {
                          if (!store.branchId) return;
                          try { await posStore.setBranchAccess(user.id, !!user.pausedBranchIds?.includes(store.branchId)); }
                          catch { /* Workspace displays the error. */ }
                        }}>{user.pausedBranchIds?.includes(store.branchId) ? 'Resume' : 'Pause'} at {store.settings.branchName}</Button>}
                      {owner && <>
                      {user.role !== 'Owner' && <Button size="sm" variant="outline" onClick={() => {
                        setAssignLater(false);
                        setEditing(user);
                        setRole(user.role);
                        setBranchIds(assignments(user.id).map(b => b.id));
                        setFormError(null);
                        setModalOpen(true);
                      }}>Edit access</Button>}
                      {user.role !== 'Owner' && <Button size="sm" variant="ghost"
                        onClick={() => { setEditing(undefined); setResetId(user.id); setFormError(null); setModalOpen(true); }}>
                        Reset password
                      </Button>}
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={user.role === 'Owner'}
                        onClick={async () => {
                          if (user.status === 'Active') { setDeactivate(user); return; }
                          const nextStatus = 'Active';
                          try { await posStore.updateStaffUser(user.id, { status: nextStatus }); } catch { return; }
                          onNotify?.(`${user.name} marked ${nextStatus}.`);
                        }}
                      >
                        {user.role === 'Owner' ? 'Protected' : user.status === 'Active' ? 'Deactivate' : 'Activate'}
                      </Button>
                      {archiveAction(user)}</>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Role Permissions Overview */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Role Permissions Matrix</CardTitle>
              <CardDescription>Permissions by primary role</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {ROLE_PERMISSIONS.map((rp) => (
              <div
                key={rp.role}
                className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4"
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span className="text-xs font-semibold text-zinc-900">{rp.role}</span>
                </div>
                <p className="mt-1.5 text-[11.5px] leading-4 text-zinc-500">{rp.summary}</p>
                <ul className="mt-3 space-y-1 text-[11px] text-zinc-700">
                  {rp.capabilities.map((cap) => (
                    <li key={cap} className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                      {cap}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <FormModal open={!!deactivate} onClose={() => setDeactivate(null)}
        title="Deactivate staff account?" submitLabel="Deactivate" submitVariant="danger"
        onSubmit={async () => {
          if (!deactivate) return;
          await posStore.updateStaffUser(deactivate.id, { status: 'Inactive' });
          onNotify?.(deactivate.name + ' deactivated.');
          setDeactivate(null);
        }}>
        <p className="text-sm"><strong>{deactivate?.name}</strong> ({deactivate?.email}) will lose access until you reactivate the account.</p>
      </FormModal>
      <FormModal
        open={modalOpen}
        onClose={() => {
          setPassword('');
          setResetId('');
          setModalOpen(false);
          setFormError(null);
        }}
        onSubmit={handleAddUser}
        title={resetId ? 'Reset password · ' + store.users.find(u => u.id === resetId)?.name : editing ? 'Edit access · ' + editing.name : 'Add staff'}
        description={resetId ? 'Existing sessions will end.' : 'The selected role applies to every assigned branch. Owner access is reserved for the business account.'}
        size="md"
        submitLabel={resetId ? 'Reset password' : editing ? 'Save access' : 'Create account'}
        submitDisabled={!resetId && !assignLater && !branchIds.length && editing?.status !== 'Inactive'}
        error={formError}
      >
        {!resetId && !editing && <>
        <FormField label="Full Name" htmlFor="usr-name" required>
          <Input id="usr-name" value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <FormField label="Email" htmlFor="usr-email" required>
          <Input
            id="usr-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>
        </>}
          {!editing && <FormField label="Password" htmlFor="usr-password" hint="At least 12 characters">
            <Input id="usr-password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} />
          </FormField>}
        {!resetId && <>
          <FormField label="Primary Role" htmlFor="usr-role" required>
            <Select id="usr-role" value={role} onChange={e => {
              setRole(e.target.value as StaffRole);
              setAssignLater(false);
            }}>
              <option>Cashier</option>
              <option>Branch Manager</option>
            </Select>
          </FormField>
          <p className="text-sm text-slate-600">{ROLE_PERMISSIONS.find(r => r.role === role)?.summary}</p>
          <fieldset className="space-y-2 text-sm">
            <legend className="mb-2 font-medium">Branch Assignments</legend>
            {!editing && role === 'Branch Manager' && (
              <label className="block rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                <span className="flex items-center gap-2 font-medium">
                  <input type="checkbox" checked={assignLater} onChange={e => setAssignLater(e.target.checked)} />
                  Assign later for a new branch
                </span>
                <span className="mt-1 block text-xs text-slate-600">
                  Create the account now, then select this manager in Branches. Sign-in stays blocked until an active branch is assigned.
                </span>
              </label>
            )}
            {!assignLater && !branchIds.length && <p className="text-xs text-slate-600">Select at least one active branch.</p>}
            {!assignLater && store.branches?.map(b => <label key={b.id} className="flex items-center gap-2">
              <input type="checkbox" disabled={!b.active} checked={branchIds.includes(b.id)}
                onChange={e => setBranchIds(e.target.checked ? [...branchIds,b.id] : branchIds.filter(id => id !== b.id))}/>
              {b.name} ({b.code}){!b.active && ' · Inactive'}{editing?.pausedBranchIds?.includes(b.id) && ' · Paused'}
            </label>)}
          </fieldset>
          {editing && conflicts(editing.id).some(b => role !== 'Branch Manager' || !branchIds.includes(b.id)) &&
            <p className="text-sm text-amber-800">Saving returns the affected branch contact designation to the Owner.</p>}
        </>}
      </FormModal>
    </AsyncStateBoundary>
  );
}
