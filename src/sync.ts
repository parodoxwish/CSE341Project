import { getAttempts, updateAttemptSyncState } from './storage';
import { api, ApiError } from './api';
const PERMANENT_STATUSES = new Set([400, 401, 403, 409]);
export function isPermanentSyncError(error: unknown): boolean {
  return error instanceof ApiError && PERMANENT_STATUSES.has(error.status);
}
let running: Promise<void> | undefined;
export function syncAttempts(onChange: () => void = () => {}): Promise<void> {
  if (running) return running;
  running = (async () => {
    for (const a of await getAttempts()) {
      if (a.syncState === 'synced' || a.syncState === 'blocked') continue;
      try {
        const { deviceToken, syncState, syncError, ...payload } = a;
        await api('/attempts', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + deviceToken },
          body: JSON.stringify(payload),
        });
        await updateAttemptSyncState(a.id, a.deviceToken, {
          syncState: 'synced',
          syncError: undefined,
        });
      } catch (e) {
        const permanent = isPermanentSyncError(e);
        const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
        await updateAttemptSyncState(a.id, a.deviceToken, {
          syncState: permanent ? 'blocked' : isOnline ? 'error' : 'pending',
          syncError: e instanceof Error ? e.message : 'Connection interrupted.',
        });
      }
      onChange();
    }
  })().finally(() => {
    running = undefined;
  });
  return running;
}
