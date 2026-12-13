import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { FormField, Input, Select } from '../components/ui/FormField';
import { FormModal } from '../components/ui/modal';
import { posStore } from '../services/posStore';
import { canRepack, repackAmounts } from '../services/rice';
import type { Product } from '../types/pos';
import { formatKg } from '../utils/unitConversion';

export function RepackRice({ products, onNotify }: {
  products: Product[];
  onNotify?: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const [weight, setWeight] = useState('');
  const familySizes = new Map<string, number>();
  for (const product of products) {
    if (product.category !== 'Rice') continue;
    const id = product.looseRiceId ?? product.id;
    familySizes.set(id, (familySizes.get(id) ?? 0) + 1);
  }
  const rice = products.filter(p => (familySizes.get(p.looseRiceId ?? p.id) ?? 0) > 1);
  if (!rice.length) return null;
  const from = rice.find(p => p.id === source);
  const options = from ? rice.filter(p => canRepack(from, p)) : [];
  const to = options.find(p => p.id === destination);
  const kg = Number(weight);
  let preview = '', warning = '';
  if (from && to && weight) {
    try {
      const { deduct, add } = repackAmounts(from, to, kg);
      preview = 'Deduct ' + formatKg(deduct, from.retailUnit) + ' from ' + from.sku +
        ' and add ' + formatKg(add, to.retailUnit) + ' to ' + to.sku + '.';
    } catch (error) {
      warning = error instanceof Error ? error.message : 'Invalid weight.';
    }
  }
  const option = (p: Product) => (
    <option key={p.id} value={p.id}>{p.name} ({p.sku}) - {formatKg(p.stockKg, p.retailUnit)}</option>
  );
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => {
        setSource(''); setDestination(''); setWeight(''); setOpen(true);
      }}>Repack rice</Button>
      <FormModal open={open} title="Repack rice" onClose={() => setOpen(false)}
        description="Move rice between loose stock, sealed packs and sacks in this branch."
        submitLabel="Repack rice" submitDisabled={!preview}
        onSubmit={async () => {
          if (!preview) return;
          await posStore.repackRice({ productId: source, destinationId: destination, kg });
          setOpen(false);
          onNotify?.('Repacked ' + kg + ' kg of rice.');
        }}>
        <FormField required label="Take from" htmlFor="rice-from">
          <Select id="rice-from" value={source} onChange={e => {
            setSource(e.target.value); setDestination(''); setWeight('');
          }}>
            <option value="" disabled>Choose available stock</option>
            {rice.filter(p => p.stockKg > 0).map(option)}
          </Select>
        </FormField>
        <FormField required label="Add to" htmlFor="rice-to">
          <Select id="rice-to" disabled={!from} value={destination}
            onChange={e => setDestination(e.target.value)}>
            <option value="" disabled>Choose a linked SKU</option>
            {options.map(option)}
          </Select>
        </FormField>
        <FormField required label="Total weight (kg)" htmlFor="rice-kg" error={warning}
          hint="For example, enter 50 to turn one 50 kg sack into ten 5 kg packs.">
          <Input id="rice-kg" type="number" min="1" step="1" value={weight}
            onChange={e => setWeight(e.target.value)} />
        </FormField>
        {preview && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{preview}</p>}
      </FormModal>
    </>
  );
}
