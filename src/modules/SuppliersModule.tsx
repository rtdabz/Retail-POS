import { useRecordArchive } from '../components/ui/useRecordArchive';
import { EmptyRecords } from '../components/ui/EmptyRecords';
import { Building2, Mail, Phone, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SuppliersSkeleton } from '../components/skeletons';
import { AsyncStateBoundary } from '../components/ui/AsyncStateBoundary';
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
import type { Supplier } from '../types/pos';

interface SuppliersModuleProps {
  onNotify?: (message: string) => void;
}

type SpecialtyFilter = 'All' | Supplier['specialty'];

export default function SuppliersModule({ onNotify }: SuppliersModuleProps) {
  const store = usePosStore();

  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'module-suppliers',
    fetcher: (signal) => fetchModuleBootstrap('suppliers', signal),
    keepPreviousData: true,
  });

  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState<SpecialtyFilter>('All');
  const [page, setPage] = useState(1);

  const [profileSupplier, setProfileSupplier] = useState<Supplier | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [specInput, setSpecInput] = useState<Supplier['specialty']>('Rice Mills');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [leadTimeDays, setLeadTimeDays] = useState('2');
  const [formError, setFormError] = useState<string | null>(null);

  const { archiveMenu, archiveAction } = useRecordArchive('suppliers', message => {
    setSearch(''); setPage(1); setSpecialty('All');
    onNotify?.(message);
  });

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.suppliers.filter((s) => {
      if (specialty !== 'All' && s.specialty !== specialty) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    });
  }, [store.suppliers, search, specialty]);

  const pageSize = 6;
  const pagedSuppliers = filteredSuppliers.slice((page - 1) * pageSize, page * pageSize);

  const avgLead = store.suppliers.length
    ? (
        store.suppliers.reduce((s, sup) => s + sup.leadTimeDays, 0) /
        store.suppliers.length
      ).toFixed(1)
    : '0';

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contactPerson.trim() || !phone.trim()) {
      setFormError('Supplier name, contact person, and phone are required.');
      return;
    }

    const sup = await posStore.addSupplier({
      name: name.trim(),
      specialty: specInput,
      contactPerson: contactPerson.trim(),
      phone: phone.trim(),
      email: email.trim() || '—',
      address: address.trim(),
      leadTimeDays: Math.max(1, Number(leadTimeDays) || 2),
      status: 'Active',
    });

    onNotify?.(`Added supplier ${sup.name}.`);
    setModalOpen(false);
    setName('');
    setContactPerson('');
    setPhone('');
    setEmail('');
    setAddress('');
    setFormError(null);
  };

  const openCreate = () => {
    setFormError(null);
    setName('');
    setContactPerson('');
    setPhone('');
    setEmail('');
    setAddress('');
    setSpecInput('Rice Mills');
    setLeadTimeDays('2');
    setModalOpen(true);
  };

  return (
    <AsyncStateBoundary
      status={status}
      skeleton={<SuppliersSkeleton />}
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
              placeholder="Search supplier, contact, or email…"
            />
            <SegmentedControl
              options={[
                { id: 'All', label: 'All' },
                { id: 'Rice Mills', label: 'Rice Mills' },
                { id: 'Food Manufacturers', label: 'Manufacturers' },
                { id: 'Agri Distributors', label: 'Distributors' },
              ]}
              value={specialty}
              onChange={(v) => {
                setSpecialty(v);
                setPage(1);
              }}
              size="xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {archiveMenu}
            <Button
              variant="primary"
              size="sm"
              onClick={openCreate}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Supplier
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile
            label="Active Suppliers"
            value={store.suppliers.filter((s) => s.status === 'Active').length}
          />
          <StatTile label="Avg. Lead Time" value={`${avgLead} days`} />
          <StatTile label="Supplied SKUs" value={store.products.length} />
        </div>

        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Supplier Directory</CardTitle>
              <CardDescription>Click a supplier row to view supplied SKUs and contacts</CardDescription>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
                  <th className="py-2.5 pl-5 pr-3">Supplier</th>
                  <th className="px-3 py-2.5">Specialty</th>
                  <th className="px-3 py-2.5">Contact Person</th>
                  <th className="px-3 py-2.5">Phone / Email</th>
                  <th className="px-3 py-2.5 text-right">Lead Time</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Status</th>
                  {<th className="px-3 py-2.5 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]/80 text-[13px]">
                {!pagedSuppliers.length && <tr><td colSpan={10}><EmptyRecords noun="suppliers" filtered={store.suppliers.length > 0} reset={() => { setSearch(''); setSpecialty('All'); setPage(1); }} create={openCreate} action="Add supplier" /></td></tr>}
                {pagedSuppliers.map((sup) => (
                  <tr
                    key={sup.id}
                    onClick={() => setProfileSupplier(sup)}
                    className="cursor-pointer transition-colors hover:bg-[#F0FDF4]"
                  >
                    <td className="py-3 pl-5 pr-3">
                      <div className="font-medium text-zinc-900"><button type="button" className="text-left font-semibold text-emerald-800 hover:underline" onClick={e => { e.stopPropagation(); setProfileSupplier(sup); }}>{sup.name}</button></div>
                      <div className="text-[11px] text-zinc-500">{sup.address}</div>
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant="neutral">{sup.specialty}</Badge>
                    </td>
                    <td className="px-3 py-3 text-xs font-medium text-zinc-700">
                      {sup.contactPerson}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <div className="text-zinc-800">{sup.phone}</div>
                      <div className="text-[11px] text-zinc-400">{sup.email}</div>
                    </td>
                    <td className="px-3 py-3 text-right text-xs text-zinc-700 tabular-nums">
                      {sup.leadTimeDays} days
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right">
                      <Badge variant={sup.status === 'Active' ? 'success' : 'neutral'} dot>
                        {sup.status}
                      </Badge>
                    </td>
                    {<td className="px-3 py-3 text-right">{archiveAction(sup)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={page}
            pageSize={pageSize}
            totalItems={filteredSuppliers.length}
            onPageChange={setPage}
          />
        </Card>
      </div>

      <Drawer
        open={profileSupplier !== null}
        onClose={() => setProfileSupplier(null)}
        title={profileSupplier?.name ?? ''}
        description={profileSupplier?.specialty}
      >
        {profileSupplier && (
          <div className="space-y-4">
            <div className="space-y-2 rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-4 text-xs">
              <div className="flex items-center gap-2 text-zinc-700">
                <Building2 className="h-3.5 w-3.5 text-zinc-400" />
                <span>{profileSupplier.address}</span>
              </div>
              <div className="flex items-center gap-2 text-zinc-700">
                <Phone className="h-3.5 w-3.5 text-zinc-400" />
                <span>
                  {profileSupplier.contactPerson} · {profileSupplier.phone}
                </span>
              </div>
              <div className="flex items-center gap-2 text-zinc-700">
                <Mail className="h-3.5 w-3.5 text-zinc-400" />
                <span>{profileSupplier.email}</span>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold text-zinc-900">Supplied Products</h3>
              <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200/80">
                {store.products
                  .filter((p) => p.supplierId === profileSupplier.id)
                  .map((p) => (
                    <div key={p.id} className="flex items-center justify-between px-3 py-2 text-xs">
                      <div>
                        <div className="font-medium text-zinc-900">{p.name}</div>
                        <div className="text-[11px] text-zinc-500">
                          {p.sku} · {p.packSize}
                        </div>
                      </div>
                      <Badge variant={p.stockKg <= p.reorderPointKg ? 'warning' : 'success'}>
                        {p.stockKg.toLocaleString('en-US', { maximumFractionDigits: 2 })} {p.retailUnit} in stock
                      </Badge>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <FormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setFormError(null);
        }}
        onSubmit={handleSaveSupplier}
        title="Add New Supplier"
        description="Register a rice mill, food manufacturer, or wholesale distributor."
        size="md"
        submitLabel="Save Supplier"
        error={formError}
      >
        <FormField label="Company Name" htmlFor="sup-name" required>
          <Input id="sup-name" value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Specialty" htmlFor="sup-spec">
            <Select
              id="sup-spec"
              value={specInput}
              onChange={(e) => setSpecInput(e.target.value as Supplier['specialty'])}
            >
              <option value="Rice Mills">Rice Mills</option>
              <option value="Food Manufacturers">Food Manufacturers</option>
              <option value="Agri Distributors">Agri Distributors</option>
            </Select>
          </FormField>
          <FormField label="Lead Time (Days)" htmlFor="sup-lead">
            <Input
              id="sup-lead"
              type="number"
              min="1"
              value={leadTimeDays}
              onChange={(e) => setLeadTimeDays(e.target.value)}
            />
          </FormField>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Contact Person" htmlFor="sup-contact" required>
            <Input
              id="sup-contact"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
            />
          </FormField>
          <FormField label="Phone" htmlFor="sup-phone" required>
            <Input id="sup-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </FormField>
        </div>
        <FormField label="Email" htmlFor="sup-email">
          <Input id="sup-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </FormField>
        <FormField label="Warehouse Address" htmlFor="sup-addr">
          <Input id="sup-addr" value={address} onChange={(e) => setAddress(e.target.value)} />
        </FormField>
      </FormModal>
    </AsyncStateBoundary>
  );
}
