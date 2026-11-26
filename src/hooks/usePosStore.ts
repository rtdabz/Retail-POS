import { useSyncExternalStore } from 'react';
import { posStore } from '../services/posStore';
import type { PosStoreState } from '../types/pos';

/** Subscribes reactively to the offline-first POS store state. */
export function usePosStore(): PosStoreState {
  return useSyncExternalStore(posStore.subscribe, posStore.getState, posStore.getState);
}
