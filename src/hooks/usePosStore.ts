import { useSyncExternalStore } from 'react';
import { posStore } from '../services/posStore';
import type { PosStoreState } from '../types/pos';

/** Subscribes reactively to the offline-first POS store state. */
export function usePosStore(): PosStoreState {
  return useSyncExternalStore(posStore.subscribe, posStore.getState, posStore.getState);
}

/** Historical reports, warehouse balances and owner archive lists need retained records. */
export function useAllRecords(): PosStoreState {
  return useSyncExternalStore(posStore.subscribe, posStore.getAllRecords, posStore.getAllRecords);
}
