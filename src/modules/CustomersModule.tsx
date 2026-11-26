import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCurrency } from '../components/analytics';
import { ProgressBar } from '../components/progress';
import { CustomersSkeleton } from '../components/skeletons';
import { AsyncStateBoundary } from '../components/ui/AsyncStateBoundary';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { FormModal } from '../components/ui/modal';
import { Drawer } from '../components/ui/Drawer';
import { FormField, Input, Select } from '../components/ui/FormField';
import { Pagination } from '../components/ui/Pagination';
import { SearchInput } from '../components/ui/SearchInput';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { StatTile } from '../components/ui/StatTile';
import { useAsyncQuery } from '../hooks/useAsyncQuery';
import { usePosStore } from '../hooks/usePosStore';
import { fetchModuleBootstrap } from '../services/dashboardService';
import { posStore } from '../services/posStore';
import type { Customer } from '../types/pos';

interface CustomersModuleProps {
  onNotify?: (message: string) => void;
}

type CustomerTypeFilter = 'All' | Customer['type'];

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export default function CustomersModule({ onNotify }: CustomersModuleProps) {
  const store = usePosStore();

  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'module-customers',
    fetcher: (signal) => fetchModuleBootstrap('customers', signal),
    keepPreviousData: true,
  });

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<CustomerTypeFilter>('All');
  const [page, setPage] = useState(1);

  const [profileCustomer, setProfileCustomer] = useState<Customer | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [custType, setCustType] = useState<Customer['type']>('Wholesale');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [creditLimit, setCreditLimit] = useState('1500');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.customers.filter((c) => {
      if (typeFilter !== 'All' && c.type !== typeFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [store.customers, search, typeFilter]);

  const pageSize = 7;
  const pagedCustomers = filteredCustomers.slice((page - 1) * pageSize, page * pageSize);

  const totalCreditBalance = store.customers.reduce((s, c) => s + c.creditBalance, 0);
  const totalSpend = store.customers.reduce((s, c) => s + c.totalSpent, 0);

  const handleSaveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setFormError('Customer name and phone number are required.');
      return;
    }

    const limit = Math.max(0, Number(creditLimit) || 0);
    const created = posStore.addCustomer({
      name: name.trim(),
      type: custType,
      phone: phone.trim(),
      email: email.trim() || '—',
      address: address.trim() || 'Local Delivery Area',
      creditLimit: limit,
      creditBalance: 0,
    });

    onNotify?.(`Added customer ${created.name}.`);
    setModalOpen(false);
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setFormError(null);
  };

  return (
    <AsyncStateBoundary
      status={status}
      skeleton={<CustomersSkeleton />}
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
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search customer name, phone, or email…"
            />
            <SegmentedControl
              options={[
                { id: 'All', label: 'All' },
                { id: 'Farm Account', label: 'Farm Accounts' },
                { id: 'Wholesale', label: 'Wholesale' },
                { id: 'Walk-in', label: 'Walk-in' },
              ]}
              value={typeFilter}
              onChange={(v) => {
                setTypeFilter(v);
                setPage(1);
              }}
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
            Add Customer
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile label="Registered Accounts" value={store.customers.length} />
          <StatTile label="Open Credit Balance" value={formatCurrency(totalCreditBalance)} />
          <StatTile label="Lifetime Account Spend" value={formatCurrency(totalSpend)} />
        </div>

        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Customer Directory</CardTitle>
              <CardDescription>Click a customer to inspect purchase history and credit terms</CardDescription>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
                  <th className="py-2.5 pl-5 pr-3">Customer</th>
                  <th className="px-3 py-2.5">Account Type</th>
                  <th className="px-3 py-2.5">Contact</th>
                  <th className="px-3 py-2.5 text-right">Orders</th>
                  <th className="px-3 py-2.5 text-right">Credit Due</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Total Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]/80 text-[13px]">
                {pagedCustomers.map((cust) => (
                  <tr
                    key={cust.id}
                    onClick={() => setProfileCustomer(cust)}
                    className="cursor-pointer transition-colors hover:bg-[#F0FDF4]"
                  >
                    <td className="py-3 pl-5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar initials={getInitials(cust.name)} size="sm" />
                        <div>
                          <div className="font-medium text-zinc-900">{cust.name}</div>
                          <div className="text-[11px] text-zinc-500">{cust.address}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <Badge
                        variant={
                          cust.type === 'Farm Account'
                            ? 'brand'
                            : cust.type === 'Wholesale'
                            ? 'success'
                            : 'neutral'
                        }
                      >
                        {cust.type}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <div className="text-zinc-800">{cust.phone}</div>
                      <div className="text-[11px] text-zinc-400">{cust.email}</div>
                    </td>
                    <td className="px-3 py-3 text-right text-xs text-zinc-700 tabular-nums">
                      {cust.ordersCount}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      <span
                        className={`text-xs font-medium ${
                          cust.creditBalance > 0 ? 'text-amber-700' : 'text-zinc-400'
                        }`}
                      >
                        {formatCurrency(cust.creditBalance)}
                      </span>
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right font-semibold text-zinc-900 tabular-nums">
                      {formatCurrency(cust.totalSpent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={page}
            pageSize={pageSize}
            totalItems={filteredCustomers.length}
            onPageChange={setPage}
          />
        </Card>
      </div>

      {/* Customer Profile Drawer */}
      <Drawer
        open={profileCustomer !== null}
        onClose={() => setProfileCustomer(null)}
        title={profileCustomer?.name ?? ''}
        description={`${profileCustomer?.type ?? ''} · Last order ${profileCustomer?.lastOrderDate ?? ''}`}
      >
        {profileCustomer && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-500">Contact</span>
                <span className="font-medium text-zinc-900">{profileCustomer.phone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Email</span>
                <span className="text-zinc-800">{profileCustomer.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Address</span>
                <span className="text-zinc-800">{profileCustomer.address}</span>
              </div>
              {profileCustomer.creditLimit > 0 && (
                <div className="border-t border-zinc-200/70 pt-3">
                  <ProgressBar
                    label="Credit Utilization"
                    value={profileCustomer.creditBalance}
                    max={profileCustomer.creditLimit}
                    supportingText={`${formatCurrency(profileCustomer.creditBalance)} / ${formatCurrency(profileCustomer.creditLimit)}`}
                    tone={profileCustomer.creditBalance > 0 ? 'warning' : 'brand'}
                  />
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold text-zinc-900">Purchase History</h3>
              <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200/80">
                {store.transactions.filter((t) => t.customerId === profileCustomer.id).length ===
                0 ? (
                  <div className="p-4 text-center text-xs text-zinc-500">
                    No recent receipts recorded for this account.
                  </div>
                ) : (
                  store.transactions
                    .filter((t) => t.customerId === profileCustomer.id)
                    .map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between px-3 py-2.5 text-xs">
                        <div>
                          <div className="font-medium text-zinc-900">
                            #{tx.receiptNo} · {tx.paymentMethod}
                          </div>
                          <div className="text-[11px] text-zinc-500">{tx.itemsSummary}</div>
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="font-semibold text-zinc-900">
                            {formatCurrency(tx.amount)}
                          </div>
                          <div className="text-[10.5px] text-zinc-400">{tx.timestamp}</div>
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Add Customer Modal */}
      <FormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setFormError(null);
        }}
        onSubmit={handleSaveCustomer}
        title="Add Customer Account"
        description="Register a farm buyer, retail store, or wholesale partner."
        size="md"
        submitLabel="Create Customer"
        error={formError}
      >
        <FormField label="Account / Customer Name" htmlFor="cust-name" required>
          <Input id="cust-name" value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Account Type" htmlFor="cust-type">
            <Select
              id="cust-type"
              value={custType}
              onChange={(e) => setCustType(e.target.value as Customer['type'])}
            >
              <option value="Wholesale">Wholesale</option>
              <option value="Farm Account">Farm Account</option>
              <option value="Walk-in">Walk-in</option>
            </Select>
          </FormField>
          <FormField label="Credit Limit ($)" htmlFor="cust-limit">
            <Input
              id="cust-limit"
              type="number"
              min="0"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
            />
          </FormField>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Phone" htmlFor="cust-phone" required>
            <Input id="cust-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </FormField>
          <FormField label="Email" htmlFor="cust-email">
            <Input id="cust-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
        </div>
        <FormField label="Delivery Address" htmlFor="cust-addr">
          <Input id="cust-addr" value={address} onChange={(e) => setAddress(e.target.value)} />
        </FormField>
      </FormModal>
    </AsyncStateBoundary>
  );
}
