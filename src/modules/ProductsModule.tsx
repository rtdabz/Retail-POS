import { FormModal } from '../components/ui/modal';
import { FormField, Select } from '../components/ui/FormField';
import type { CatalogChoice } from '../services/workspace';
import { packContents } from '../utils/unitConversion';
import { useRecordArchive } from '../components/ui/useRecordArchive';
import { EmptyRecords } from '../components/ui/EmptyRecords';
import type { Product } from '../types/pos';
import type { NavItemId } from '../types/dashboard';
import { CategoryFilter } from '../components/ui/CategoryFilter';
import { Edit2, Plus, Power } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCurrency } from '../components/analytics';
import { ProductsSkeleton } from '../components/skeletons';
import { AsyncStateBoundary } from '../components/ui/AsyncStateBoundary';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Pagination } from '../components/ui/Pagination';
import { SearchInput } from '../components/ui/SearchInput';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { StatTile } from '../components/ui/StatTile';
import { useAsyncQuery } from '../hooks/useAsyncQuery';
import { usePosStore } from '../hooks/usePosStore';
import { fetchModuleBootstrap } from '../services/dashboardService';
import { posStore } from '../services/posStore';
import { formatKg, formatSackEquivalent } from '../utils/unitConversion';

interface ProductsModuleProps {
  onNavigate: (id: NavItemId) => void;
  onEditProduct: (id: string) => void;
  onNotify?: (message: string) => void;
}

type StatusFilter = 'All' | 'Active' | 'Inactive';

export default function ProductsModule({ onNotify, onNavigate, onEditProduct }: ProductsModuleProps) {
  const store = usePosStore();

  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'module-products',
    fetcher: (signal) => fetchModuleBootstrap('products', signal),
    keepPreviousData: true,
  });

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [page, setPage] = useState(1);

  const [deactivated, setDeactivated] = useState<Product | null>(null);
  const { archiveMenu, archiveAction } = useRecordArchive('products', message => {
    setSearch(''); setPage(1); setCategoryFilter('All'); setStatusFilter('All'); setDeactivated(null);
    onNotify?.(message);
  });

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (statusFilter === 'Active' && !p.active) return false;
      if (statusFilter === 'Inactive' && p.active) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.subcategory?.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [store.products, search, categoryFilter, statusFilter]);

  const pageSize = 7;
  const pagedProducts = filteredProducts.slice((page - 1) * pageSize, page * pageSize);

  const categoryCount = new Set(store.products.map(p => p.category)).size;
  const subcategoryCount = new Set(store.products.map(p => p.subcategory).filter(Boolean)).size;
  const activeCount = store.products.filter((p) => p.active).length;

  return (
    <AsyncStateBoundary
      status={status}
      skeleton={<ProductsSkeleton />}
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
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Search SKU, barcode, or product name…"
            />
            <CategoryFilter value={categoryFilter}
              onChange={value => { setCategoryFilter(value); setPage(1); }}
            />
            <SegmentedControl
              options={[
                { id: 'All', label: 'All Status' },
                { id: 'Active', label: 'Active' },
                { id: 'Inactive', label: 'Inactive' },
              ]}
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              size="xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {archiveMenu}
            <AddFromCatalog key={store.branchId} branchName={store.settings.branchName} onAdded={name => {
              setSearch(''); setPage(1); setCategoryFilter('All'); setStatusFilter('All');
              onNotify?.(name + ' added to ' + store.settings.branchName + '.');
            }} />
            <Button variant="primary" size="sm" onClick={() => onNavigate('add-product')}>
              <Plus className="h-3.5 w-3.5" />
              Add Product
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile
            label="Active SKUs"
            value={activeCount}
            trailing={<Badge variant="success">{store.products.length} total</Badge>}
          />
          <StatTile label="Categories in use" value={categoryCount} />
          <StatTile label="Subcategories in use" value={subcategoryCount} />
        </div>

        {deactivated && !store.products.find(p => p.id === deactivated.id)?.active && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            <span>{deactivated.name} is hidden from checkout.</span>
            <Button size="sm" onClick={async () => {
              try { await posStore.updateProduct(deactivated.id, { active: true }); } catch { return; }
              setDeactivated(null);
            }}>Undo</Button>
          </div>
        )}
        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Product Catalog</CardTitle>
              <CardDescription>SKUs, barcodes, pack sizes, and pricing tiers</CardDescription>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            {pagedProducts.length === 0 ? (
              <EmptyRecords noun="products" filtered={store.products.length > 0} reset={() => { setSearch(''); setCategoryFilter('All'); setPage(1); setStatusFilter('All'); }} create={() => onNavigate('add-product')} action="Add first product" />
            ) : (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
                    <th className="py-2.5 pl-5 pr-3">SKU</th>
                    <th className="px-3 py-2.5">Product &amp; Stock</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5 text-right">Retail</th>
                    <th className="px-3 py-2.5 text-right">Wholesale</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]/80 text-[13px]">
                  {pagedProducts.map((prod) => (
                    <tr key={prod.id} className="transition-colors hover:bg-[#F0FDF4]">
                      <td className="whitespace-nowrap py-3 pl-5 pr-3 font-medium text-zinc-900 tabular-nums">
                        {prod.sku}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-zinc-900">{prod.name}</div>
                        <div className="text-[11px] text-zinc-500 tabular-nums">
                          {formatKg(prod.stockKg, prod.retailUnit)} ({prod.netWeightKg ? formatKg(prod.stockKg * prod.netWeightKg) : formatSackEquivalent(prod.stockKg, prod.sackWeightKg, prod.wholesaleUnit)}) · #{prod.barcode} · {prod.warehouseBin}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={prod.category === 'Rice' ? 'brand' : 'neutral'}>
                          {prod.category}
                        </Badge>
                        {prod.subcategory && <span className="block text-xs text-slate-500">{prod.subcategory}</span>}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <div className="font-semibold text-zinc-900">
                          {formatCurrency(prod.retailPrice)} / {prod.retailUnit}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <div className="font-semibold text-zinc-900">
                          {formatCurrency(prod.wholesalePrice)} / {prod.wholesaleUnit}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {packContents(prod)} ·{' '}
                          {formatCurrency(
                            prod.sackWeightKg > 0 ? prod.wholesalePrice / (prod.netWeightKg ?? prod.sackWeightKg) : 0
                          )}
                          /{prod.netWeightKg ? 'kg' : prod.retailUnit}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={prod.active ? 'success' : 'neutral'} dot>
                          {prod.active ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onEditProduct(prod.id)}
                            aria-label={`Edit ${prod.name}`}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <button
                            type="button"
                            onClick={async () => {
                              try { await posStore.updateProduct(prod.id, { active: !prod.active }); } catch { return; }
                              setDeactivated(prod.active ? prod : null);
                              setPage(1);
                              onNotify?.(
                                `${prod.name} marked ${prod.active ? 'inactive' : 'active'}.`
                              );
                            }}
                            aria-label={(prod.active ? 'Hide from checkout · ' : 'Show in checkout · ') + prod.name}
                            title={prod.active ? 'Deactivate and hide from checkout' : 'Activate SKU'}
                            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 cursor-pointer"
                          >
                            <Power className="h-3.5 w-3.5" />
                          </button>
                          {archiveAction(prod)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <Pagination
            page={page}
            pageSize={pageSize}
            totalItems={filteredProducts.length}
            onPageChange={setPage}
          />
        </Card>
      </div>
    </AsyncStateBoundary>
  );
}

function AddFromCatalog({ branchName, onAdded }: { branchName: string; onAdded: (name: string) => void }) {
  const [choices, setChoices] = useState<CatalogChoice[]>();
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const product = choices?.find(p => p.id === selected);
  async function loadChoices() {
    setLoading(true);
    setError('');
    setSelected('');
    try {
      setChoices(await posStore.availableProducts());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the catalog.');
    } finally {
      setLoading(false);
    }
  }
  return <>
    <Button variant="outline" size="sm" isLoading={loading} onClick={loadChoices}>Add from catalog</Button>
    <FormModal open={!!choices || !!error} title={'Add to ' + branchName} error={error}
      onClose={() => { setChoices(undefined); setError(''); }}
      submitLabel="Add to branch" submitDisabled={!product}
      onSubmit={async () => {
        if (!product) return;
        await posStore.assignProduct(product.id);
        setChoices(undefined);
        onAdded(product.name);
      }}>
      {choices?.length ? (
        <FormField label="Catalog product" htmlFor="catalog-product"
          hint="This branch starts with zero stock. Prices and product details are shared.">
          <Select id="catalog-product" value={selected} onChange={e => setSelected(e.target.value)}>
            <option disabled value="">Choose a product</option>
            {choices.map(p => <option key={p.id} value={p.id}>{p.sku} - {p.name} ({p.packSize})</option>)}
          </Select>
        </FormField>
      ) : choices && <p>No other active products are available. Use Add Product to create a new SKU.</p>}
    </FormModal>
  </>;
}
