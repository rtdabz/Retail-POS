import { Archive, ArchiveRestore } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useAllRecords } from '../../hooks/usePosStore';
import { posStore } from '../../services/posStore';
import type { ArchiveKind, PosStoreState } from '../../types/pos';
import { Button } from './Button';
import { SearchInput } from './SearchInput';
import { DetailsModal, FormModal } from './modal';

type Entry = PosStoreState[ArchiveKind][number];

const descriptions = {
  products: 'Hidden from checkout, purchasing and stock alerts. Existing stock stays in warehouse totals.',
  customers: 'Hidden from customer selection. Past purchases and receipts stay available.',
  suppliers: 'Hidden from new orders and supplier selection. Existing product links and order history stay intact.',
  users: 'The cashier will be signed out and lose access. Their receipts and shift history stay available.',
};

function reference(item: Entry) {
  if ('sku' in item) return [item.sku, item.barcode, item.stockKg + ' ' + item.retailUnit].join(' · ');
  if ('assignedRegister' in item) return item.email + ' · ' + item.assignedRegister;
  return [item.phone, item.email].filter(Boolean).join(' · ');
}

export function useRecordArchive(kind: ArchiveKind, onChange: (message: string) => void) {
  const owner = useAuth()?.role === 'Owner';
  const records = useAllRecords()[kind];
  const [browsing, setBrowsing] = useState(false);
  const [selected, setSelected] = useState<Entry>();
  const [query, setQuery] = useState('');
  const archived = records.filter(item => item.archivedAt);
  const restoring = Boolean(selected?.archivedAt);
  const label = kind === 'users' ? 'staff accounts' : kind;
  const matches = browsing ? archived.filter(item =>
    (item.name + ' ' + reference(item)).toLowerCase().includes(query.trim().toLowerCase())
  ).sort((a, b) => b.archivedAt!.localeCompare(a.archivedAt!)) : [];

  function archiveAction(item: Entry) {
    if (!owner || item.id === 'cust-walkin' || ('role' in item && item.role === 'Owner')) return null;
    return (
      <Button size="sm" variant="ghost" aria-label={'Archive ' + item.name}
        onClick={event => { event.stopPropagation(); setSelected(item); }}>
        <Archive className="size-4" /> Archive
      </Button>
    );
  }

  const archiveMenu = owner && (
    <>
      <Button size="sm" onClick={() => { setQuery(''); setBrowsing(true); }}>
        <Archive className="size-4" /> Archived ({archived.length})
      </Button>
      {browsing && !selected && (
        <DetailsModal open onClose={() => setBrowsing(false)} title={'Archived ' + label}
          description="Restore a record to return it to the current list." size="lg">
          {archived.length > 0 && <SearchInput className="w-full" value={query} onChange={setQuery}
            placeholder={'Search archived ' + label} />}
          {!matches.length && <p className="py-8 text-center text-sm text-slate-500" role="status">
            {archived.length ? 'No matching records.' : 'No archived ' + label + '.'}
          </p>}
          <ul className="divide-y divide-slate-100">
            {matches.map(item => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0 break-words text-sm">
                  <strong>{item.name}</strong>
                  <p className="text-xs text-slate-600">{reference(item)}</p>
                  <p className="mt-1 text-xs text-slate-500">Archived {new Date(item.archivedAt!).toLocaleDateString()}</p>
                </div>
                <Button size="sm" aria-label={'Restore ' + item.name} onClick={() => setSelected(item)}>
                  <ArchiveRestore className="size-4" /> Restore
                </Button>
              </li>
            ))}
          </ul>
        </DetailsModal>
      )}
      {selected && (
        <FormModal open onClose={() => setSelected(undefined)}
          title={(restoring ? 'Restore ' : 'Archive ') + selected.name + '?'}
          description={reference(selected)} submitLabel={restoring ? 'Restore' : 'Archive'}
          onSubmit={async () => {
            await posStore.setArchived(kind, selected.id, !restoring);
            setSelected(undefined);
            setBrowsing(false);
            onChange(selected.name + (restoring ? ' restored.' : ' archived.'));
          }}>
          <p className="text-sm text-slate-700">{restoring
            ? kind === 'users' ? 'This cashier will stay inactive until you choose Activate.'
              : 'active' in selected && !selected.active ? 'This product will stay inactive until you activate it.'
              : 'The record will return with its original details and history.'
            : descriptions[kind]}</p>
          {!restoring && <p className="text-sm">You can restore this record from Archived.</p>}
        </FormModal>
      )}
    </>
  );
  return { archiveMenu, archiveAction };
}
