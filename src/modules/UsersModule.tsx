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
    role: 'Manager',
    summary: 'Full store control, pricing, refunds, and system settings.',
    capabilities: ['POS Checkout & Refunds', 'Products & Pricing', 'Purchase Orders & Users'],
  },
  {
    role: 'Cashier',
    summary: 'Front-counter checkout, receipt lookup, and customer selection.',
    capabilities: ['POS Checkout', 'Sales Receipts View', 'Walk-in & Wholesale Billing'],
  },
  {
    role: 'Warehouse',
    summary: 'Stock receiving, cycle count adjustments, and low-stock monitoring.',
    capabilities: ['Inventory Adjustments', 'PO Receiving', 'Supplier Coordination'],
  },
];

export default function UsersModule({ onNotify }: UsersModuleProps) {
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
  const [role, setRole] = useState<StaffRole>('Cashier');
  const [assignedRegister, setAssignedRegister] = useState('Register 01');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.users.filter((u) => {
      if (roleFilter !== 'All' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.assignedRegister.toLowerCase().includes(q)
      );
    });
  }, [store.users, search, roleFilter]);

  const activeCount = store.users.filter((u) => u.status === 'Active').length;

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !email.includes('@')) {
      setFormError('Valid full name and email address are required.');
      return;
    }

    const user = posStore.addStaffUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      assignedRegister: assignedRegister.trim() || 'Register 01',
      status: 'Active',
    });

    onNotify?.(`Added staff account for ${user.name} (${user.role}).`);
    setModalOpen(false);
    setName('');
    setEmail('');
    setFormError(null);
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
              placeholder="Search staff name, email, or register…"
            />
            <SegmentedControl
              options={[
                { id: 'All', label: 'All Roles' },
                { id: 'Manager', label: 'Manager' },
                { id: 'Cashier', label: 'Cashier' },
                { id: 'Warehouse', label: 'Warehouse' },
              ]}
              value={roleFilter}
              onChange={setRoleFilter}
              size="xs"
            />
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setFormError(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Staff User
          </Button>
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
              <CardDescription>Manage cashiers, warehouse staff, and manager roles</CardDescription>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
                  <th className="py-2.5 pl-5 pr-3">User</th>
                  <th className="px-3 py-2.5">Role</th>
                  <th className="px-3 py-2.5">Terminal / Register</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Last Active</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]/80 text-[13px]">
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
                          user.role === 'Manager'
                            ? 'brand'
                            : user.role === 'Warehouse'
                            ? 'warning'
                            : 'neutral'
                        }
                      >
                        {user.role}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-xs text-zinc-700">{user.assignedRegister}</td>
                    <td className="px-3 py-3">
                      <Badge variant={user.status === 'Active' ? 'success' : 'neutral'} dot>
                        {user.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-right text-xs text-zinc-500">
                      {user.lastActive}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const nextStatus = user.status === 'Active' ? 'Inactive' : 'Active';
                          posStore.updateStaffUser(user.id, { status: nextStatus });
                          onNotify?.(`${user.name} marked ${nextStatus}.`);
                        }}
                      >
                        {user.status === 'Active' ? 'Deactivate' : 'Activate'}
                      </Button>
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
              <CardDescription>Access levels enforced across register and warehouse screens</CardDescription>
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

      <FormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setFormError(null);
        }}
        onSubmit={handleAddUser}
        title="Add Staff User"
        description="Assign terminal access and operational role."
        size="md"
        submitLabel="Create User"
        error={formError}
      >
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Role" htmlFor="usr-role">
            <Select
              id="usr-role"
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRole)}
            >
              <option value="Cashier">Cashier</option>
              <option value="Warehouse">Warehouse</option>
              <option value="Manager">Manager</option>
            </Select>
          </FormField>
          <FormField label="Assigned Terminal" htmlFor="usr-reg">
            <Input
              id="usr-reg"
              value={assignedRegister}
              onChange={(e) => setAssignedRegister(e.target.value)}
            />
          </FormField>
        </div>
      </FormModal>
    </AsyncStateBoundary>
  );
}
