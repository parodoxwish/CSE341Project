import { getAttempts, saveAttempt } from './storage';
import { api } from './api';
let running: Promise<void> | undefined;
export function syncAttempts(onChange: () => void = () => {}): Promise<void> {
  if (running) return running;
  running = (async () => {
    for (const a of await getAttempts()) {
      if (a.syncState === 'synced') continue;
      try {
        const { deviceToken, syncState, syncError, ...payload } = a;
        await api('/attempts', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + deviceToken },
          body: JSON.stringify(payload),
        });
        await saveAttempt({ ...a, syncState: 'synced', syncError: undefined });
      } catch (e) {
        await saveAttempt({
          ...a,
          syncState: navigator.onLine ? 'error' : 'pending',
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
