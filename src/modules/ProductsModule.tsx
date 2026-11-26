import { Edit2, Plus, Power } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCurrency } from '../components/analytics';
import { ProductsSkeleton } from '../components/skeletons';
import { AsyncStateBoundary } from '../components/ui/AsyncStateBoundary';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { FormModal } from '../components/ui/modal';
import { FormField, Input, Select } from '../components/ui/FormField';
import { Pagination } from '../components/ui/Pagination';
import { SearchInput } from '../components/ui/SearchInput';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { StatTile } from '../components/ui/StatTile';
import { useAsyncQuery } from '../hooks/useAsyncQuery';
import { usePosStore } from '../hooks/usePosStore';
import { fetchModuleBootstrap } from '../services/dashboardService';
import { posStore } from '../services/posStore';
import type { Product, ProductCategory } from '../types/pos';
import { formatKg, formatSackEquivalent, roundCurrency, roundKg } from '../utils/unitConversion';

interface ProductsModuleProps {
  onNotify?: (message: string) => void;
}

type CategoryFilter = 'All' | ProductCategory;
type StatusFilter = 'All' | 'Active' | 'Inactive';

interface ProductFormState {
  sku: string;
  barcode: string;
  name: string;
  category: ProductCategory;
  retailUnit: string;
  wholesaleUnit: string;
  packSize: string;
  sackWeightKg: string;
  retailPrice: string;
  wholesalePrice: string;
  stockKg: string;
  reorderPointKg: string;
  supplierId: string;
  warehouseBin: string;
}

export default function ProductsModule({ onNotify }: ProductsModuleProps) {
  const store = usePosStore();

  const { status, error, isRefetching, refetch } = useAsyncQuery({
    queryKey: 'module-products',
    fetcher: (signal) => fetchModuleBootstrap('products', signal),
    keepPreviousData: true,
  });

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [page, setPage] = useState(1);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof ProductFormState, string>>>({});
  const [form, setForm] = useState<ProductFormState>({
    sku: '',
    barcode: '',
    name: '',
    category: 'Rice',
    retailUnit: 'kg',
    wholesaleUnit: 'sack',
    packSize: '25 kg sack',
    sackWeightKg: '25',
    retailPrice: '',
    wholesalePrice: '',
    stockKg: '0',
    reorderPointKg: String(store.settings.defaultReorderPoint),
    supplierId: store.suppliers[0]?.id ?? '',
    warehouseBin: 'Bay A-01',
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
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [store.products, search, categoryFilter, statusFilter]);

  const pageSize = 7;
  const pagedProducts = filteredProducts.slice((page - 1) * pageSize, page * pageSize);

  const riceCount = store.products.filter((p) => p.category === 'Rice').length;
  const feedCount = store.products.filter((p) => p.category === 'Feeds').length;
  const activeCount = store.products.filter((p) => p.active).length;

  const openCreateDrawer = () => {
    setEditingProduct(null);
    setFormErrors({});
    setForm({
      sku: '',
      barcode: '',
      name: '',
      category: 'Rice',
      retailUnit: 'kg',
      wholesaleUnit: 'sack',
      packSize: '25 kg sack',
      sackWeightKg: '25',
      retailPrice: '',
      wholesalePrice: '',
      stockKg: '0',
      reorderPointKg: String(store.settings.defaultReorderPoint),
      supplierId: store.suppliers[0]?.id ?? '',
      warehouseBin: 'Bay A-01',
    });
    setDrawerOpen(true);
  };

  const openEditDrawer = (product: Product) => {
    setEditingProduct(product);
    setFormErrors({});
    setForm({
      sku: product.sku,
      barcode: product.barcode,
      name: product.name,
      category: product.category,
      retailUnit: product.retailUnit,
      wholesaleUnit: product.wholesaleUnit,
      packSize: product.packSize,
      sackWeightKg: String(product.sackWeightKg),
      retailPrice: String(product.retailPrice),
      wholesalePrice: String(product.wholesalePrice),
      stockKg: String(product.stockKg),
      reorderPointKg: String(product.reorderPointKg),
      supplierId: product.supplierId,
      warehouseBin: product.warehouseBin,
    });
    setDrawerOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Partial<Record<keyof ProductFormState, string>> = {};

    if (!form.sku.trim()) errors.sku = 'SKU is required.';
    if (!form.barcode.trim()) errors.barcode = 'Barcode is required.';
    if (!form.name.trim()) errors.name = 'Product name is required.';
    if (!form.retailUnit.trim()) errors.retailUnit = 'Retail unit is required.';
    if (!form.wholesaleUnit.trim()) errors.wholesaleUnit = 'Wholesale unit is required.';

    const sackWeight = Number(form.sackWeightKg);
    if (!Number.isFinite(sackWeight) || sackWeight <= 0) {
      errors.sackWeightKg = 'Sack weight (kg) must be > 0.';
    }

    const retail = Number(form.retailPrice);
    if (!Number.isFinite(retail) || retail <= 0) errors.retailPrice = 'Enter valid retail price.';

    const wholesale = Number(form.wholesalePrice);
    if (!Number.isFinite(wholesale) || wholesale <= 0) {
      errors.wholesalePrice = 'Enter valid wholesale price.';
    }

    const reorderKg = Number(form.reorderPointKg);
    if (!Number.isFinite(reorderKg) || reorderKg < 0) {
      errors.reorderPointKg = 'Reorder threshold (kg) cannot be negative.';
    }

    const duplicateSku = store.products.some(
      (p) => p.sku.toLowerCase() === form.sku.trim().toLowerCase() && p.id !== editingProduct?.id
    );
    if (duplicateSku) errors.sku = 'This SKU already exists.';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const cleanRetailUnit = form.retailUnit.trim();
    const cleanWholesaleUnit = form.wholesaleUnit.trim();
    const derivedPackSize =
      form.packSize.trim() || `${roundKg(sackWeight)} kg ${cleanWholesaleUnit}`;

    if (editingProduct) {
      posStore.updateProduct(editingProduct.id, {
        sku: form.sku.trim().toUpperCase(),
        barcode: form.barcode.trim(),
        name: form.name.trim(),
        category: form.category,
        retailUnit: cleanRetailUnit,
        wholesaleUnit: cleanWholesaleUnit,
        packSize: derivedPackSize,
        sackWeightKg: roundKg(sackWeight),
        retailPrice: roundCurrency(retail),
        wholesalePrice: roundCurrency(wholesale),
        reorderPointKg: roundKg(reorderKg),
        supplierId: form.supplierId,
        warehouseBin: form.warehouseBin.trim() || 'Bay A-01',
      });
      onNotify?.(`Updated product ${form.name.trim()}.`);
    } else {
      const initialStockKg = Math.max(0, roundKg(Number(form.stockKg) || 0));
      posStore.addProduct({
        sku: form.sku.trim().toUpperCase(),
        barcode: form.barcode.trim(),
        name: form.name.trim(),
        category: form.category,
        retailUnit: cleanRetailUnit,
        wholesaleUnit: cleanWholesaleUnit,
        packSize: derivedPackSize,
        sackWeightKg: roundKg(sackWeight),
        retailPrice: roundCurrency(retail),
        wholesalePrice: roundCurrency(wholesale),
        stockKg: initialStockKg,
        reorderPointKg: roundKg(reorderKg),
        supplierId: form.supplierId,
        warehouseBin: form.warehouseBin.trim() || 'Bay A-01',
        active: true,
      });
      onNotify?.(`Added new SKU ${form.sku.trim().toUpperCase()}.`);
    }

    setDrawerOpen(false);
  };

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
            <SegmentedControl
              options={[
                { id: 'All', label: 'All' },
                { id: 'Rice', label: 'Rice' },
                { id: 'Feeds', label: 'Feeds' },
              ]}
              value={categoryFilter}
              onChange={(val) => {
                setCategoryFilter(val);
                setPage(1);
              }}
              size="xs"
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

          <Button variant="primary" size="sm" onClick={openCreateDrawer}>
            <Plus className="h-3.5 w-3.5" />
            Add Product
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile
            label="Active SKUs"
            value={activeCount}
            trailing={<Badge variant="success">{store.products.length} total</Badge>}
          />
          <StatTile
            label="Rice Varieties"
            value={riceCount}
            trailing={<Badge variant="brand">10kg–50kg</Badge>}
          />
          <StatTile
            label="Feed Formulations"
            value={feedCount}
            trailing={<Badge variant="neutral">Poultry · Hog · Aqua</Badge>}
          />
        </div>

        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Product Catalog</CardTitle>
              <CardDescription>SKUs, barcodes, pack sizes, and pricing tiers</CardDescription>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            {pagedProducts.length === 0 ? (
              <div className="flex h-48 items-center justify-center text-xs text-zinc-500">
                No products match your filters.
              </div>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
                    <th className="py-2.5 pl-5 pr-3">SKU</th>
                    <th className="px-3 py-2.5">Product &amp; Stock (Base kg)</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5 text-right">Retail (per kg)</th>
                    <th className="px-3 py-2.5 text-right">Wholesale (per sack)</th>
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
                          {formatKg(prod.stockKg)} ({formatSackEquivalent(prod.stockKg, prod.sackWeightKg, prod.wholesaleUnit)}) · #{prod.barcode} · {prod.warehouseBin}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={prod.category === 'Rice' ? 'brand' : 'neutral'}>
                          {prod.category}
                        </Badge>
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
                          {prod.sackWeightKg} kg ·{' '}
                          {formatCurrency(
                            prod.sackWeightKg > 0 ? prod.wholesalePrice / prod.sackWeightKg : 0
                          )}
                          /kg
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
                            onClick={() => openEditDrawer(prod)}
                            aria-label={`Edit ${prod.name}`}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <button
                            type="button"
                            onClick={() => {
                              posStore.updateProduct(prod.id, { active: !prod.active });
                              onNotify?.(
                                `${prod.name} marked ${prod.active ? 'inactive' : 'active'}.`
                              );
                            }}
                            title={prod.active ? 'Deactivate SKU' : 'Activate SKU'}
                            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 cursor-pointer"
                          >
                            <Power className="h-3.5 w-3.5" />
                          </button>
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

      <FormModal
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSubmit={handleSave}
        title={editingProduct ? `Edit ${editingProduct.name}` : 'Add New Product'}
        description="Configure SKU, barcode, pack unit, and retail/wholesale pricing."
        size="lg"
        closeOnBackdropClick={false}
        submitLabel={editingProduct ? 'Save Changes' : 'Create Product'}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="SKU" htmlFor="prod-sku" required error={formErrors.sku}>
            <Input
              id="prod-sku"
              value={form.sku}
              hasError={Boolean(formErrors.sku)}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              placeholder="RIC-JAS-50"
            />
          </FormField>
          <FormField label="Barcode" htmlFor="prod-barcode" required error={formErrors.barcode}>
            <Input
              id="prod-barcode"
              value={form.barcode}
              hasError={Boolean(formErrors.barcode)}
              onChange={(e) => setForm({ ...form, barcode: e.target.value })}
              placeholder="4800010010501"
            />
          </FormField>
        </div>

        <FormField label="Product Name" htmlFor="prod-name" required error={formErrors.name}>
          <Input
            id="prod-name"
            value={form.name}
            hasError={Boolean(formErrors.name)}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Jasmine Fragrant Rice"
          />
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField label="Category" htmlFor="prod-category">
            <Select
              id="prod-category"
              value={form.category}
              onChange={(e) =>
                setForm({ ...form, category: e.target.value as ProductCategory })
              }
            >
              <option value="Rice">Rice</option>
              <option value="Feeds">Feeds</option>
            </Select>
          </FormField>

          <FormField label="Base / Retail Unit" htmlFor="prod-retail-unit" required error={formErrors.retailUnit}>
            <Input
              id="prod-retail-unit"
              value={form.retailUnit}
              hasError={Boolean(formErrors.retailUnit)}
              onChange={(e) => setForm({ ...form, retailUnit: e.target.value })}
              placeholder="kg"
            />
          </FormField>

          <FormField label="Wholesale Unit" htmlFor="prod-wholesale-unit" required error={formErrors.wholesaleUnit}>
            <Input
              id="prod-wholesale-unit"
              value={form.wholesaleUnit}
              hasError={Boolean(formErrors.wholesaleUnit)}
              onChange={(e) => {
                const nextUnit = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  wholesaleUnit: nextUnit,
                  packSize: `${prev.sackWeightKg || '25'} kg ${nextUnit || 'sack'}`,
                }));
              }}
              placeholder="sack"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField
            label="Sack / Bag Capacity (kg)"
            htmlFor="prod-weight"
            required
            error={formErrors.sackWeightKg}
            hint="Kilograms deducted per 1 wholesale unit sold."
          >
            <Input
              id="prod-weight"
              type="number"
              step="0.5"
              min="0.5"
              value={form.sackWeightKg}
              hasError={Boolean(formErrors.sackWeightKg)}
              onChange={(e) => {
                const nextWeight = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  sackWeightKg: nextWeight,
                  packSize: `${nextWeight || '25'} kg ${prev.wholesaleUnit || 'sack'}`,
                }));
              }}
            />
          </FormField>

          <FormField label="Pack Label" htmlFor="prod-pack">
            <Input
              id="prod-pack"
              value={form.packSize}
              onChange={(e) => setForm({ ...form, packSize: e.target.value })}
              placeholder="50 kg sack"
            />
          </FormField>
        </div>

        <div className="space-y-3 rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Independent Selling Prices
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField
              label={`Retail Price ($ / ${form.retailUnit || 'kg'})`}
              htmlFor="prod-retail"
              required
              error={formErrors.retailPrice}
            >
              <Input
                id="prod-retail"
                type="number"
                step="0.01"
                value={form.retailPrice}
                hasError={Boolean(formErrors.retailPrice)}
                onChange={(e) => setForm({ ...form, retailPrice: e.target.value })}
              />
            </FormField>
            <FormField
              label={`Wholesale Price ($ / ${form.wholesaleUnit || 'sack'})`}
              htmlFor="prod-wholesale"
              required
              error={formErrors.wholesalePrice}
              hint={
                Number(form.wholesalePrice) > 0 && Number(form.sackWeightKg) > 0
                  ? `Approx. ${formatCurrency(Number(form.wholesalePrice) / Number(form.sackWeightKg))}/kg at ${form.sackWeightKg} kg capacity`
                  : 'Set independently from retail price.'
              }
            >
              <Input
                id="prod-wholesale"
                type="number"
                step="0.01"
                value={form.wholesalePrice}
                hasError={Boolean(formErrors.wholesalePrice)}
                onChange={(e) => setForm({ ...form, wholesalePrice: e.target.value })}
              />
            </FormField>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {!editingProduct && (
            <FormField label="Opening Stock (kg)" htmlFor="prod-stock">
              <Input
                id="prod-stock"
                type="number"
                min="0"
                step="0.5"
                value={form.stockKg}
                onChange={(e) => setForm({ ...form, stockKg: e.target.value })}
              />
            </FormField>
          )}
          <FormField label="Reorder Threshold (kg)" htmlFor="prod-reorder" required error={formErrors.reorderPointKg}>
            <Input
              id="prod-reorder"
              type="number"
              min="0"
              step="1"
              value={form.reorderPointKg}
              hasError={Boolean(formErrors.reorderPointKg)}
              onChange={(e) => setForm({ ...form, reorderPointKg: e.target.value })}
            />
          </FormField>
          <FormField label="Warehouse Bin" htmlFor="prod-bin">
            <Input
              id="prod-bin"
              value={form.warehouseBin}
              onChange={(e) => setForm({ ...form, warehouseBin: e.target.value })}
            />
          </FormField>
        </div>

        <FormField label="Primary Supplier" htmlFor="prod-supplier">
          <Select
            id="prod-supplier"
            value={form.supplierId}
            onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
          >
            {store.suppliers.map((sup) => (
              <option key={sup.id} value={sup.id}>
                {sup.name}
              </option>
            ))}
          </Select>
        </FormField>
      </FormModal>
    </AsyncStateBoundary>
  );
}
