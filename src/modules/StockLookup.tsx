import { BranchSelector } from '../components/layout/BranchSelector';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, PackageSearch, ScanBarcode, X } from 'lucide-react';
import { formatCurrency } from '../components/analytics/formatters';
import { Card, CardHeader, CardTitle } from '../components/ui/Card';
import { DetailsModal } from '../components/ui/modal';
import { availability, StockTable } from './StockTable';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/ui/Pagination';
import { allowsFractions } from '../data/units';
import { usePosStore } from '../hooks/usePosStore';
import type { Product, SellingType } from '../types/pos';
import {
  formatKg, getAvailableSellingUnits, getSellingUnit, getUnitPrice, roundCurrency, roundKg, toBaseKg,
} from '../utils/unitConversion';

const pageSize = 7;
const field = 'h-11 min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15';

function PriceCheck({ product }: { product: Product }) {
  const [unit, setUnit] = useState<SellingType>('Retail');
  const [quantity, setQuantity] = useState('1');
  const qty = Number(quantity);
  const fractional = unit === 'Retail' && allowsFractions(product.retailUnit);
  const valid = qty > 0 && Number.isSafeInteger(Math.round(qty * 100)) &&
    (fractional ? roundKg(qty) === qty : Number.isInteger(qty));
  const available = getAvailableSellingUnits(product, unit);
  const enough = qty <= available;
  const unitLabel = getSellingUnit(product, unit);
  return (
    <div className="flex flex-wrap items-end gap-3 border-t border-slate-100 bg-slate-50 px-4 py-4 sm:px-5">
      <label className="grid w-24 gap-1 text-xs font-medium text-slate-600">Quantity
        <input type="number" inputMode={fractional ? 'decimal' : 'numeric'} className={field}
          min={fractional ? 0.01 : 1} step={fractional ? 0.01 : 1} value={quantity}
          onFocus={e => e.currentTarget.select()} onChange={e => setQuantity(e.target.value)} />
      </label>
      <label className="grid min-w-32 flex-1 gap-1 text-xs font-medium text-slate-600 sm:max-w-52">Selling unit
        <select className={field} value={unit}
          onChange={e => { setUnit(e.target.value as SellingType); setQuantity('1'); }}>
          <option value="Retail">Retail · {product.retailUnit}</option>
          <option value="Wholesale">Wholesale · {product.wholesaleUnit}</option>
        </select>
      </label>
      <div role="status" className="min-w-48 flex-1 self-center text-sm sm:text-right">
        {!valid ? <p className="text-amber-800">{fractional ? 'Enter a positive quantity with up to two decimal places.' : 'Enter a positive whole number.'}</p> :
          <>
            <p className="text-slate-600">Item subtotal <strong className="ml-2 text-lg text-slate-900">
              {formatCurrency(roundCurrency(qty * getUnitPrice(product, unit)))}
            </strong></p>
            <p className={enough ? 'text-emerald-800' : 'font-medium text-red-700'}>
              {enough ? 'Available · ' + formatKg(toBaseKg(product, unit, qty), product.retailUnit) + ' needed'
                : 'Insufficient stock · ' + formatKg(available, unitLabel) + ' available'}
            </p>
          </>}
      </div>
    </div>
  );
}

export function StockLookup({ initialSku = '' }: { initialSku?: string }) {
  const { products } = usePosStore();
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initialSku);
  const [category, setCategory] = useState('');
  const [stock, setStock] = useState('');
  const [priceId, setPriceId] = useState<string>();
  const [page, setPage] = useState(1);
  const catalog = useMemo(() => products.filter(p => p.active && !p.archivedAt), [products]);
  const selected = priceId ? catalog.find(product => product.id === priceId) : undefined;
  const categories = useMemo(() => [...new Set(catalog.map(p => p.category))].sort(), [catalog]);
  const term = query.trim().toLowerCase();
  const exact = term && catalog.find(p => p.barcode?.toLowerCase() === term || p.sku.toLowerCase() === term);
  const matches = catalog.filter(p => {
    if (category && p.category !== category) return false;
    if (stock && availability(p) !== stock) return false;
    if (exact) return p.id === exact.id;
    return !term || [p.name, p.sku, p.barcode, p.category, p.subcategory, p.warehouseBin]
      .some(value => value?.toLowerCase().includes(term));
  });
  const current = Math.min(page, Math.max(1, Math.ceil(matches.length / pageSize)));
  const visible = matches.slice((current - 1) * pageSize, current * pageSize);

  function reset() {
    setQuery('');
    setCategory('');
    setStock('');
    setPage(1);
    search.current?.focus();
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key !== 'F2' || document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      search.current?.focus();
      search.current?.select();
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  return (
    <section aria-label="Stock lookup" className="@container space-y-4">
      <div role="search" className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm @min-[760px]:grid-cols-[1fr_12rem_10rem]">
        <div className="col-span-2 flex flex-wrap items-center gap-2 @min-[760px]:col-span-1">
          <div className="relative flex min-w-0 flex-1 basis-48 items-center">
            <ScanBarcode className="pointer-events-none absolute left-3 size-5 text-emerald-800" />
            <input ref={search} autoFocus autoComplete="off" aria-label="Find stock" aria-keyshortcuts="F2"
              className={field + ' w-full pl-11 pr-12'} placeholder="Scan barcode or search by product or SKU"
              value={query} onChange={e => { setQuery(e.target.value); setPage(1); }}
              onKeyDown={e => {
                if (e.key === 'Escape') reset();
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (exact) { setCategory(''); setStock(''); setPage(1); }
                  e.currentTarget.select();
                }
              }} />
            {query ? <button type="button" aria-label="Clear search" className="absolute right-0 grid size-11 place-items-center text-slate-500"
              onClick={() => { setQuery(''); setPage(1); search.current?.focus(); }}><X className="size-4" /></button> :
              <kbd className="pointer-events-none absolute right-3 rounded border border-slate-200 px-1.5 text-xs text-slate-500">F2</kbd>}
          </div>
          <BranchSelector />
        </div>
        <select className={field} aria-label="Category" value={category} onChange={e => { setCategory(e.target.value); setPage(1); }}>
          <option value="">All categories</option>
          {categories.map(name => <option key={name}>{name}</option>)}
        </select>
        <select className={field} aria-label="Availability" value={stock} onChange={e => { setStock(e.target.value); setPage(1); }}>
          <option value="">All stock levels</option>
          <option>In stock</option>
          <option>Low stock</option>
          <option>Out of stock</option>
        </select>
      </div>
      <Card className="overflow-hidden">
        <CardHeader className="items-center">
          <CardTitle>Stock levels <span aria-live="polite" className="ml-2 text-xs font-normal text-slate-500">
            {matches.length} {matches.length === 1 ? 'product' : 'products'}
          </span></CardTitle>
          {(query || category || stock) && <Button size="sm" variant="ghost" onClick={reset}>Clear all</Button>}
        </CardHeader>
        <div className="overflow-x-auto">
          <StockTable view="lookup" products={visible}
            empty={
              <div className="px-4 py-10 text-center">
                <PackageSearch className="mx-auto mb-3 size-8 text-slate-400" />
                <h3 className="font-semibold">{catalog.length ? 'No matching products' : 'No active products'}</h3>
                <p className="mt-1 text-sm text-slate-600">{catalog.length ? 'Check the spelling or clear the filters and scan again.' : 'Ask the owner to add or activate a product.'}</p>
              </div>
            }
            action={product => (
              <Button size="sm" aria-label={'Price check for ' + product.name} aria-haspopup="dialog"
                onClick={() => setPriceId(product.id)}>
                <Calculator className="size-4 text-emerald-800" /> Price check
              </Button>
            )}
          />
        </div>
        {matches.length > pageSize && <Pagination page={current} pageSize={pageSize} totalItems={matches.length}
          onPageChange={setPage} itemLabel="products" ariaLabel="Stock lookup pages" />}
      </Card>
      {selected && (
        <DetailsModal open onClose={() => setPriceId(undefined)} title={'Price check · ' + selected.name}
          description={selected.sku + ' · ' + formatKg(selected.stockKg, selected.retailUnit) + ' available'} size="lg">
          <p className="text-sm text-slate-600">
            Retail {formatCurrency(selected.retailPrice)} / {selected.retailUnit} · Wholesale {formatCurrency(selected.wholesalePrice)} / {selected.wholesaleUnit}
          </p>
          <PriceCheck product={selected} />
        </DetailsModal>
      )}
    </section>
  );
}
