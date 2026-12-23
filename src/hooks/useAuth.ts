import { useSyncExternalStore } from 'react';
import {
  getAuthState,
  getServerAuthState,
  subscribeAuthState,
} from '../services/authService';
import type { ClientAuthState } from '../services/authService';

// AUT-R07: UI reage a login/logout sem recarregar o app
export function useAuthState(): ClientAuthState {
  return useSyncExternalStore(
    subscribeAuthState,
    getAuthState,
    getServerAuthState,
  );
}
