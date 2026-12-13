import { useState, type ReactNode } from 'react';
import { ArrowLeft, Boxes, Package, Tags, Wallet } from 'lucide-react';
import type { NavItemId } from '../types/dashboard';
import { isLooseRice, ricePackaging, riceWeights } from '../services/rice';
import { allowsFractions, presetsFor, units } from '../data/units';
import { categories, subcategoriesFor } from '../data/categories';
import { formatCurrency } from '../components/analytics';
import { Button } from '../components/ui/Button';
import { Card, CardTitle } from '../components/ui/Card';
import { FormField, Input, Select } from '../components/ui/FormField';
import { usePosStore } from '../hooks/usePosStore';
import { posStore } from '../services/posStore';
import type { Product, ProductCategory } from '../types/pos';
import { roundCurrency, roundKg } from '../utils/unitConversion';

interface ProductFormState {
  looseRiceId: string;
  netWeightKg: number;
  unitCost: string;
  sku: string;
  barcode: string;
  name: string;
  category: ProductCategory;
  subcategory: string;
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

interface ProductFormProps {
  editingProduct?: Product;
  onClose: () => void;
  onNotify?: (message: string) => void;
}

export default function ProductPage({ editingProduct, onNavigate, onNotify }: {
  editingProduct?: Product | null;
  onNavigate: (id: NavItemId) => void;
  onNotify?: (message: string) => void;
}) {
  const { branchId } = usePosStore();
  const onClose = () => onNavigate('products');
  if (editingProduct === null) {
    return (
      <div className="space-y-4">
        <p role="alert">This product is no longer available.</p>
        <Button onClick={onClose}>Back to products</Button>
      </div>
    );
  }
  return <ProductForm key={`${branchId}:${editingProduct?.id}`} editingProduct={editingProduct} onClose={onClose} onNotify={onNotify} />;
}

function Section({ title, icon: Icon, children }: {
  title: string;
  icon: typeof Package;
  children: ReactNode;
}) {
  return (
    <Card className="min-w-0 space-y-4 p-4 sm:p-5">
      <div className="flex items-center gap-2.5">
        <span className="rounded-lg bg-emerald-50 p-2 text-emerald-800"><Icon size={17} /></span>
        <CardTitle>{title}</CardTitle>
      </div>
      {children}
    </Card>
  );
}

function ProductForm({ editingProduct, onClose, onNotify }: ProductFormProps) {
  const store = usePosStore();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof ProductFormState, string>>>({});
  const [form, setForm] = useState<ProductFormState>(() => editingProduct ? {
    looseRiceId: editingProduct.looseRiceId ?? '',
    netWeightKg: editingProduct.netWeightKg ?? 5,
    unitCost: editingProduct.unitCost?.toString() ?? '',
    sku: editingProduct.sku,
    barcode: editingProduct.barcode,
    name: editingProduct.name,
    category: categories.some(c => c.name === editingProduct.category) ? editingProduct.category : '',
    subcategory: editingProduct.subcategory ?? '',
    retailUnit: editingProduct.retailUnit,
    wholesaleUnit: editingProduct.wholesaleUnit,
    packSize: editingProduct.packSize,
    sackWeightKg: String(editingProduct.sackWeightKg),
    retailPrice: String(editingProduct.retailPrice),
    wholesalePrice: String(editingProduct.wholesalePrice),
    stockKg: String(editingProduct.stockKg),
    reorderPointKg: String(editingProduct.reorderPointKg),
    supplierId: editingProduct.supplierId,
    warehouseBin: editingProduct.warehouseBin,
  } : {
    looseRiceId: '', netWeightKg: 5, unitCost: '',
    sku: '',
    barcode: '',
    name: '',
    category: categories[0].name,
    subcategory: '',
    ...presetsFor(categories[0].name)[0],
    retailPrice: '',
    wholesalePrice: '',
    stockKg: '0',
    reorderPointKg: String(store.settings.defaultReorderPoint),
    supplierId: store.suppliers[0]?.id ?? '',
    warehouseBin: 'Bay A-01',
  });

  const packaged = Boolean(form.looseRiceId);
  const looseProducts = store.products.filter(p => isLooseRice(p) && p.active);
  function selectRice(id: string, kg: number) {
    const loose = looseProducts.find(p => p.id === id);
    if (!loose) {
      setForm({ ...form, ...presetsFor('Rice')[0], looseRiceId: '', name: '', unitCost: '',
        reorderPointKg: String(store.settings.defaultReorderPoint), stockKg: '0' });
      return;
    }
    const pack = ricePackaging(kg);
    setForm({ ...form, ...pack, sackWeightKg: '1', looseRiceId: id, netWeightKg: kg,
      name: loose.name + ' ' + pack.packSize, subcategory: loose.subcategory ?? '',
      supplierId: loose.supplierId, reorderPointKg: '0', stockKg: '0',
      unitCost: '', retailPrice: '', wholesalePrice: '' });
  }
  const fractional = allowsFractions(form.retailUnit);
  const presets = presetsFor(form.category);
  const selectedPreset = presets.find(p => p.retailUnit === form.retailUnit &&
    p.wholesaleUnit === form.wholesaleUnit && p.sackWeightKg === form.sackWeightKg &&
    p.packSize === form.packSize);
  const changePack = (patch: Partial<ProductFormState>) => {
    const next = { ...form, ...patch };
    next.packSize = [next.sackWeightKg, next.retailUnit, next.wholesaleUnit].join(' ');
    setForm(next);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaveError('');
    const errors: Partial<Record<keyof ProductFormState, string>> = {};
    if (!form.category) errors.category = 'Choose a category.';

    if (!form.sku.trim()) errors.sku = 'SKU is required.';
    if (!form.barcode.trim()) errors.barcode = 'Barcode is required.';
    if (!form.name.trim()) errors.name = 'Product name is required.';
    if (!form.retailUnit.trim()) errors.retailUnit = 'Retail unit is required.';
    if (!form.wholesaleUnit.trim()) errors.wholesaleUnit = 'Wholesale unit is required.';

    const sackWeight = Number(form.sackWeightKg);
    if (!Number.isFinite(sackWeight) || sackWeight <= 0 || roundKg(sackWeight) !== sackWeight) {
      errors.sackWeightKg = 'Enter a positive capacity with up to two decimal places.';
    } else if (!fractional && !Number.isInteger(sackWeight)) {
      errors.sackWeightKg = 'Enter a whole number of retail units.';
    }

    if (packaged && (!Number.isFinite(Number(form.unitCost)) || Number(form.unitCost) <= 0 ||
        roundCurrency(Number(form.unitCost)) !== Number(form.unitCost))) {
      errors.unitCost = 'Enter a positive cost with up to two decimals.';
    }
    const retail = Number(form.retailPrice);
    if (!Number.isFinite(retail) || retail <= 0) errors.retailPrice = 'Enter valid retail price.';

    const wholesale = Number(form.wholesalePrice);
    if (!Number.isFinite(wholesale) || wholesale <= 0) {
      errors.wholesalePrice = 'Enter valid wholesale price.';
    }

    const reorderKg = Number(form.reorderPointKg);
    if (!Number.isFinite(reorderKg) || reorderKg < 0) {
      errors.reorderPointKg = 'Enter a nonnegative threshold.';
    } else if (!fractional && !Number.isInteger(reorderKg)) {
      errors.reorderPointKg = 'Enter a whole number.';
    }
    const opening = Number(form.stockKg);
    if (!editingProduct && (!Number.isFinite(opening) || opening < 0 || (!fractional && !Number.isInteger(opening)))) {
      errors.stockKg = fractional ? 'Enter a nonnegative quantity.' : 'Enter a nonnegative whole number.';
    }

    const duplicateSku = store.products.some(
      (p) => p.sku.toLowerCase() === form.sku.trim().toLowerCase() && p.id !== editingProduct?.id
    );
    if (store.products.some(p => p.id !== editingProduct?.id && p.barcode.toLowerCase() === form.barcode.trim().toLowerCase())) {
      errors.barcode = 'This barcode already exists.';
    }
    if (duplicateSku) errors.sku = 'This SKU already exists.';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      const first = Object.keys(errors)[0];
      const ids: Record<string, string> = {
        sackWeightKg: 'weight', retailPrice: 'retail', wholesalePrice: 'wholesale',
        stockKg: 'stock', reorderPointKg: 'reorder', retailUnit: 'retail-unit', wholesaleUnit: 'wholesale-unit',
      };
      document.getElementById('prod-' + (ids[first] ?? first))?.focus();
      return;
    }

    const cleanRetailUnit = form.retailUnit.trim();
    const cleanWholesaleUnit = form.wholesaleUnit.trim();
    const derivedPackSize =
      form.packSize.trim() || `${roundKg(sackWeight)} ${cleanRetailUnit} ${cleanWholesaleUnit}`;

    const values = {
      ...(packaged && { looseRiceId: form.looseRiceId, netWeightKg: form.netWeightKg, unitCost: Number(form.unitCost) }),
      sku: form.sku.trim().toUpperCase(),
      barcode: form.barcode.trim(),
      name: form.name.trim(),
      category: form.category,
      subcategory: form.subcategory,
      retailUnit: cleanRetailUnit,
      wholesaleUnit: cleanWholesaleUnit,
      packSize: derivedPackSize,
      sackWeightKg: roundKg(sackWeight),
      retailPrice: roundCurrency(retail),
      wholesalePrice: roundCurrency(wholesale),
      reorderPointKg: roundKg(reorderKg),
      supplierId: form.supplierId,
      warehouseBin: form.warehouseBin.trim() || 'Bay A-01',
    };
    setSaving(true);
    setFormErrors({});
    try {
      if (editingProduct) {
        await posStore.updateProduct(editingProduct.id, values);
        onNotify?.(`Updated product ${values.name}.`);
      } else {
        await posStore.addProduct({ ...values, stockKg: roundKg(opening), active: true });
        onNotify?.(`Added new SKU ${values.sku}.`);
      }
      onClose();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  const details = (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <p className="col-span-full text-sm text-zinc-600">{editingProduct ? 'Details and prices are shared by branches carrying this product.' : 'This product will be added only to ' + store.settings.branchName + '.'} Stock, reorder threshold and bin apply only to {store.settings.branchName}.</p>
        <FormField label="SKU" htmlFor="prod-sku" required error={formErrors.sku}>
          <Input
            id="prod-sku"
            autoFocus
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="Category" htmlFor="prod-category" error={formErrors.category}>
          <Select
            id="prod-category" disabled={packaged}
            value={form.category}
            onChange={e => {
              const category = e.target.value;
              setForm({ ...form, category, subcategory: '',
                ...(!editingProduct && presetsFor(category)[0]) });
            }}
          >
            {!form.category && <option disabled value="">Select category</option>}
            {categories.map(c => <option key={c.name}>{c.name}</option>)}
          </Select>
        </FormField>
        <FormField label="Subcategory" htmlFor="prod-subcategory">
          <Select
            id="prod-subcategory"
            value={form.subcategory}
            disabled={!subcategoriesFor(form.category).length}
            onChange={e => setForm({ ...form, subcategory: e.target.value })}
          >
            <option value="">None</option>
            {subcategoriesFor(form.category).map(name => <option key={name}>{name}</option>)}
          </Select>
        </FormField>
      </div>
    </>
  );
  const standardPackaging = (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormField label="Packaging preset" htmlFor="prod-preset">
            <Select id="prod-preset" value={selectedPreset?.packSize ?? ''}
              onChange={e => {
                const preset = presets.find(p => p.packSize === e.target.value);
                if (preset) setForm({ ...form, ...preset });
                else setForm({ ...form, packSize: '' });
              }}>
              <option value="">Custom packaging</option>
              {presets.map(p => <option key={p.packSize} disabled={Boolean(editingProduct && p.retailUnit !== editingProduct.retailUnit)}>{p.packSize}</option>)}
            </Select>
          </FormField>
        </div>
        <FormField label="Base / Retail Unit" htmlFor="prod-retail-unit" required error={formErrors.retailUnit}
          hint={editingProduct ? 'The stock unit stays fixed for saved products.' : undefined}>
          <Select id="prod-retail-unit" value={form.retailUnit} disabled={Boolean(editingProduct)}
            onChange={e => changePack({ retailUnit: e.target.value })}>
            {!units.some(u => u.abbreviation === form.retailUnit) && <option>{form.retailUnit}</option>}
            {units.map(u => <option key={u.abbreviation} value={u.abbreviation}>{u.name} ({u.abbreviation})</option>)}
          </Select>
        </FormField>
        <FormField label="Wholesale Unit" htmlFor="prod-wholesale-unit" required error={formErrors.wholesaleUnit}>
          <Select id="prod-wholesale-unit" value={form.wholesaleUnit}
            onChange={e => changePack({ wholesaleUnit: e.target.value })}>
            {!units.some(u => u.abbreviation === form.wholesaleUnit) && <option>{form.wholesaleUnit}</option>}
            {units.map(u => <option key={u.abbreviation} value={u.abbreviation}>{u.name} ({u.abbreviation})</option>)}
          </Select>
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField
          label={`Capacity (${form.retailUnit} per ${form.wholesaleUnit})`}
          htmlFor="prod-weight"
          required
          error={formErrors.sackWeightKg}
          hint={`Selling 1 ${form.wholesaleUnit} deducts ${form.sackWeightKg || 0} ${form.retailUnit} from stock.`}
        >
          <Input
            id="prod-weight"
            type="number"
            step={fractional ? '0.01' : '1'}
            min={fractional ? '0.01' : '1'}
            value={form.sackWeightKg}
            hasError={Boolean(formErrors.sackWeightKg)}
            onChange={e => changePack({ sackWeightKg: e.target.value })}
          />
        </FormField>

        <FormField label="Pack Label" htmlFor="prod-pack">
          <Input
            id="prod-pack"
            value={form.packSize}
            onChange={(e) => setForm({ ...form, packSize: e.target.value })}
            placeholder="Enter a pack label"
          />
        </FormField>
      </div>
    </>
  );
  const packaging = (
    <>
      {form.category === 'Rice' && (!editingProduct || packaged) && (
        <FormField label="Rice stock" htmlFor="rice-source"
          hint={packaged ? 'Each sealed pack or sack has its own SKU and barcode. Enter stock in whole units. To use existing stock, start at zero and choose Repack rice in Inventory.'
            : 'Save loose rice first. Then add each sealed size as a new product linked to that rice.'}>
          <Select id="rice-source" disabled={!!editingProduct} value={form.looseRiceId}
            onChange={e => selectRice(e.target.value, form.netWeightKg)}>
            <option value="">Standard packaging (shared stock)</option>
            {packaged && !looseProducts.some(p => p.id === form.looseRiceId) &&
              <option value={form.looseRiceId}>Linked rice unavailable</option>}
            {looseProducts.map(p => <option key={p.id} value={p.id}>Separate packs of {p.name} ({p.sku})</option>)}
          </Select>
        </FormField>
      )}
      {packaged ? (
        <FormField label="Net weight per unit" htmlFor="rice-weight">
          <Select id="rice-weight" disabled={!!editingProduct} value={form.netWeightKg}
            onChange={e => selectRice(form.looseRiceId, Number(e.target.value))}>
            {riceWeights.map(kg => <option key={kg} value={kg}>{ricePackaging(kg).packSize}</option>)}
          </Select>
        </FormField>
      ) : standardPackaging}
    </>
  );
  const pricing = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {packaged && (
        <FormField label={'Cost per ' + form.retailUnit + ' (PHP)'} htmlFor="prod-unitCost" required error={formErrors.unitCost}>
          <Input id="prod-unitCost" type="number" min="0.01" step="0.01" value={form.unitCost}
            onChange={e => setForm({ ...form, unitCost: e.target.value })} />
        </FormField>
      )}
      <FormField
        label={`Retail Price (₱ / ${form.retailUnit || 'kg'})`}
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
        label={`Wholesale Price (₱ / ${form.wholesaleUnit || 'sack'})`}
        htmlFor="prod-wholesale"
        required
        error={formErrors.wholesalePrice}
        hint="Set independently from the retail price."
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
      {Number(form.sackWeightKg) > 0 && (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900 sm:col-span-2">
          {packaged ? 'One sale deducts one ' + form.packSize + ' from this SKU.' :
            'Selling 1 ' + form.wholesaleUnit + ' removes ' + form.sackWeightKg + ' ' + form.retailUnit + ' from stock.'}
          {Number(form.wholesalePrice) > 0 && <> Equivalent price · {formatCurrency(Number(form.wholesalePrice) / (packaged ? form.netWeightKg : Number(form.sackWeightKg)))} per {packaged ? 'kg' : form.retailUnit}.</>}
        </p>
      )}
    </div>
  );
  const inventory = (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label={`${editingProduct ? 'Current Stock' : 'Opening Stock'} (${form.retailUnit})`} error={formErrors.stockKg} htmlFor="prod-stock">
          <Input
            id="prod-stock"
            hasError={Boolean(formErrors.stockKg)}
            type="number"
            min="0"
            step={fractional ? '0.01' : '1'}
            readOnly={Boolean(editingProduct)}
            value={editingProduct?.stockKg ?? form.stockKg}
            onChange={(e) => setForm({ ...form, stockKg: e.target.value })}
          />
        </FormField>
        <FormField label={`Reorder Threshold (${form.retailUnit})`} htmlFor="prod-reorder" required error={formErrors.reorderPointKg}>
          <Input
            id="prod-reorder"
            type="number"
            min="0"
            step={fractional ? '0.01' : '1'}
            value={form.reorderPointKg}
            hasError={Boolean(formErrors.reorderPointKg)}
            onChange={(e) => setForm({ ...form, reorderPointKg: e.target.value })}
          />
        </FormField>
        <div className="sm:col-span-2">
          <FormField label="Warehouse Bin" htmlFor="prod-bin">
            <Input
              id="prod-bin"
              value={form.warehouseBin}
              onChange={(e) => setForm({ ...form, warehouseBin: e.target.value })}
            />
          </FormField>
        </div>
      </div>

      <FormField label="Primary Supplier" htmlFor="prod-supplier">
        <Select
          id="prod-supplier"
          value={form.supplierId}
          onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
        >
          <option value="">No supplier</option>
          {form.supplierId && !store.suppliers.some(s => s.id === form.supplierId) &&
            <option disabled value={form.supplierId}>Archived supplier · keep existing link</option>}
          {store.suppliers.map((sup) => (
            <option key={sup.id} value={sup.id}>
              {sup.name}
            </option>
          ))}
        </Select>
      </FormField>
    </>
  );

  return (
    <form onSubmit={handleSave} aria-labelledby="product-form-title" noValidate
      className="mx-auto max-w-[1240px] space-y-5 pb-4 [&_input]:scroll-my-24 [&_select]:scroll-my-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <button type="button" disabled={saving} onClick={onClose}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 hover:underline">
            <ArrowLeft size={15} /> Back to products
          </button>
          <h2 id="product-form-title" className="text-2xl font-semibold tracking-tight text-slate-900">
            {editingProduct ? `Edit ${editingProduct.name}` : 'Add new product'}
          </h2>
        </div>
        <p className="text-xs text-slate-500"><span className="text-red-600">*</span> Required fields</p>
      </div>
      <fieldset disabled={saving} className="grid min-w-0 gap-5 lg:grid-cols-[1.15fr_1fr]">
        <div className="min-w-0 space-y-5">
          <Section title="Product details" icon={Tags}>{details}</Section>
          <Section title="Packaging & units" icon={Package}>{packaging}</Section>
        </div>
        <div className="min-w-0 space-y-5">
          <Section title="Selling prices" icon={Wallet}>{pricing}</Section>
          <Section title="Inventory & supplier" icon={Boxes}>{inventory}</Section>
        </div>
      </fieldset>
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        {saveError && <p role="alert" className="mr-auto text-sm text-red-700">{saveError}</p>}
        <Button disabled={saving} onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" isLoading={saving}>
          {editingProduct ? 'Save Changes' : 'Create Product'}
        </Button>
      </div>
    </form>
  );
}
