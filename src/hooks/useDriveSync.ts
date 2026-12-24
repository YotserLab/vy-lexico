import { useSyncExternalStore } from 'react';
import {
  getDriveSyncStatus,
  getServerDriveSyncStatus,
  subscribeDriveSync,
} from '../services/driveSync';
import type { DriveSyncStatus } from '../services/driveSync';

// SYN-R05: UI reage ao estado da sincronização sem recarregar o app
export function useDriveSyncStatus(): DriveSyncStatus {
  return useSyncExternalStore(
    subscribeDriveSync,
    getDriveSyncStatus,
    getServerDriveSyncStatus,
  );
}
