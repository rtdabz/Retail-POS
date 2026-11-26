import { Check } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '../Button';
import { SearchInput } from '../SearchInput';
import { ModalBody } from './ModalBody';
import { ModalFooter } from './ModalFooter';
import { ModalHeader } from './ModalHeader';
import { SaaSModal, type ModalSize } from './SaaSModal';

export interface SelectionModalProps<T> {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  items: T[];
  getItemId: (item: T) => string;
  getSearchText: (item: T) => string;
  renderItem: (item: T, selected: boolean) => ReactNode;
  multiple?: boolean;
  selectedIds?: string[];
  onConfirm: (selectedItems: T[]) => void | Promise<void>;
  searchPlaceholder?: string;
  emptyMessage?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  size?: ModalSize;
  isLoading?: boolean;
  closeOnBackdropClick?: boolean;
}

/**
 * Reusable searchable selection modal supporting single and multi-select lists.
 */
export function SelectionModal<T>({
  open,
  onClose,
  title,
  description,
  items,
  getItemId,
  getSearchText,
  renderItem,
  multiple = false,
  selectedIds = [],
  onConfirm,
  searchPlaceholder = 'Filter items…',
  emptyMessage = 'No matching items found.',
  confirmLabel = 'Apply Selection',
  cancelLabel = 'Cancel',
  size = 'md',
  isLoading = false,
  closeOnBackdropClick = true,
}: SelectionModalProps<T>) {
  const [query, setQuery] = useState('');
  const [draftIds, setDraftIds] = useState<string[]>(selectedIds);
  const [pendingConfirm, setPendingConfirm] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setDraftIds(selectedIds);
      setPendingConfirm(false);
    }
  }, [open, selectedIds]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => getSearchText(item).toLowerCase().includes(q));
  }, [items, query, getSearchText]);

  const busy = Boolean(isLoading || pendingConfirm);
  const draftSet = useMemo(() => new Set(draftIds), [draftIds]);

  const toggleItem = (id: string) => {
    if (busy) return;
    setDraftIds((prev) => {
      if (!multiple) {
        return prev[0] === id ? [] : [id];
      }
      return prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
    });
  };

  const handleConfirm = async () => {
    if (busy || draftIds.length === 0) return;
    const selectedItems = items.filter((item) => draftSet.has(getItemId(item)));
    try {
      const result = onConfirm(selectedItems);
      if (result && typeof (result as Promise<void>).then === 'function') {
        setPendingConfirm(true);
        await result;
      }
    } finally {
      if (mountedRef.current) {
        setPendingConfirm(false);
      }
    }
  };

  return (
    <SaaSModal
      open={open}
      onClose={onClose}
      size={size}
      closeOnBackdropClick={closeOnBackdropClick}
      preventClose={busy}
      hasDescription={Boolean(description)}
    >
      <ModalHeader title={title} description={description} />

      <div className="shrink-0 border-b border-zinc-100 px-5 py-3 dark:border-zinc-800">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder={searchPlaceholder}
          className="w-full"
        />
      </div>

      <ModalBody className="space-y-1.5">
        {filteredItems.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-500">{emptyMessage}</div>
        ) : (
          <div role="listbox" aria-multiselectable={multiple} className="space-y-1.5">
            {filteredItems.map((item) => {
              const id = getItemId(item);
              const selected = draftSet.has(id);
              return (
                <button
                  key={id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => toggleItem(id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#16A34A] bg-[#DCFCE7]/50 text-[#14532D] dark:bg-emerald-950/30 dark:text-zinc-50'
                      : 'border-[#E2E8F0] bg-white hover:bg-[#F0FDF4] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800/70'
                  }`}
                >
                  <div className="min-w-0 flex-1">{renderItem(item, selected)}</div>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-white transition-colors ${
                      selected
                        ? 'border-[#16A34A] bg-[#16A34A]'
                        : 'border-[#E2E8F0] bg-white dark:border-zinc-700 dark:bg-zinc-800'
                    }`}
                  >
                    {selected && <Check className="h-3.5 w-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </ModalBody>

      <ModalFooter
        leftContent={
          <span className="tabular-nums">
            {draftIds.length} selected
          </span>
        }
      >
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          isLoading={busy}
          disabled={draftIds.length === 0 || busy}
          onClick={handleConfirm}
        >
          {confirmLabel}
        </Button>
      </ModalFooter>
    </SaaSModal>
  );
}
