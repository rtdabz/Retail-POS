import { useSyncExternalStore } from 'react';
import { authService, type AuthSession } from '../services/authService';

export function useAuth(): AuthSession | null {
  return useSyncExternalStore(
    authService.subscribe,
    authService.getSession,
    authService.getSession
  );
}
