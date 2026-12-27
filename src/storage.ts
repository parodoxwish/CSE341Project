import type { Activity, Attempt, Bundle, Draft } from './types';
const DB = 'dailysteps-v1';
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('settings');
      r.result.createObjectStore('attempts', { keyPath: 'id' });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function transaction<T>(
  store: string,
  mode: IDBTransactionMode,
  operation: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode),
      r = operation(t.objectStore(store));
    let value: T;
    r.onsuccess = () => {
      value = r.result;
    };
    t.oncomplete = () => {
      db.close();
      resolve(value);
    };
    t.onerror = () => {
      db.close();
      reject(t.error);
    };
    t.onabort = () => {
      db.close();
      reject(t.error || new Error('Storage operation interrupted.'));
    };
  });
}
export const getBundle = () =>
  transaction<Bundle | undefined>('settings', 'readonly', (s) => s.get('bundle'));
export const saveBundle = (bundle: Bundle) =>
  transaction('settings', 'readwrite', (s) => s.put(bundle, 'bundle'));
export const getDraft = () =>
  transaction<Draft | undefined>('settings', 'readonly', (s) => s.get('draft'));
export const saveDraft = (draft: Draft) =>
  transaction('settings', 'readwrite', (s) => s.put(draft, 'draft'));
export const removeDraft = () => transaction('settings', 'readwrite', (s) => s.delete('draft'));
export function findDraftActivity(
  draft: Draft | undefined,
  bundle: Bundle | undefined,
): Activity | undefined {
  if (!draft || !bundle || draft.studentId !== bundle.student.id) return undefined;
  const activity = bundle.activities.find(
    (a) => a.id === draft.activityId && a.version === draft.version,
  );
  if (!activity || draft.index < 0 || draft.index >= activity.tasks.length) return undefined;
  return activity;
}
export function isDraftResumable(
  draft: Draft | undefined,
  bundle: Bundle | undefined,
): boolean {
  return Boolean(findDraftActivity(draft, bundle));
}
export function resolveDraftForPrepare(
  draft: Draft | undefined,
  currentBundle: Bundle | undefined,
  nextBundle: Bundle,
): 'keep' | 'discard' | 'block' {
  if (!draft) return 'keep';
  if (draft.studentId !== nextBundle.student.id) {
    return isDraftResumable(draft, currentBundle) ? 'block' : 'discard';
  }
  return isDraftResumable(draft, nextBundle) ? 'keep' : 'discard';
}
export const getAttempts = () => transaction<Attempt[]>('attempts', 'readonly', (s) => s.getAll());
export const saveAttempt = (attempt: Attempt) =>
  transaction('attempts', 'readwrite', (s) => s.put(attempt));
export async function updateAttemptSyncState(
  id: string,
  expectedToken: string,
  update: { syncState: Attempt['syncState']; syncError?: string },
): Promise<boolean> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction('attempts', 'readwrite');
    const store = t.objectStore('attempts');
    const req = store.get(id);
    let updated = false;
    req.onsuccess = () => {
      const current = req.result as Attempt | undefined;
      if (!current || current.syncState === 'synced') return;
      if (update.syncState !== 'synced' && current.deviceToken !== expectedToken) return;
      store.put({
        ...current,
        syncState: update.syncState,
        syncError: update.syncError,
      });
      updated = true;
    };
    t.oncomplete = () => {
      db.close();
      resolve(updated);
    };
    t.onerror = () => {
      db.close();
      reject(t.error);
    };
    t.onabort = () => {
      db.close();
      reject(t.error || new Error('Storage operation interrupted.'));
    };
  });
}
export async function refreshStudentAttemptTokens(
  studentId: string,
  deviceToken: string,
): Promise<number> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction('attempts', 'readwrite');
    const store = t.objectStore('attempts');
    const req = store.getAll();
    let count = 0;
    req.onsuccess = () => {
      for (const a of (req.result as Attempt[]) || []) {
        if (a.studentId !== studentId || a.syncState === 'synced') continue;
        store.put({
          ...a,
          deviceToken,
          syncState: 'pending',
          syncError: undefined,
        });
        count += 1;
      }
    };
    t.oncomplete = () => {
      db.close();
      resolve(count);
    };
    t.onerror = () => {
      db.close();
      reject(t.error);
    };
    t.onabort = () => {
      db.close();
      reject(t.error || new Error('Storage operation interrupted.'));
    };
  });
}
export const getSound = async () =>
  Boolean(await transaction('settings', 'readonly', (s) => s.get('sound')));
export const setSound = (sound: boolean) =>
  transaction('settings', 'readwrite', (s) => s.put(sound, 'sound'));
export async function finishAttempt(attempt: Attempt) {
  const db = await open();
  return new Promise<void>((resolve, reject) => {
    const t = db.transaction(['settings', 'attempts'], 'readwrite');
    t.objectStore('attempts').put(attempt);
    t.objectStore('settings').delete('draft');
    t.oncomplete = () => {
      db.close();
      resolve();
    };
    t.onerror = () => {
      db.close();
      reject(t.error);
    };
    t.onabort = () => {
      db.close();
      reject(t.error);
    };
  });
}
