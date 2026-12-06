import type { Attempt, Bundle, Draft } from './types';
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
export const getAttempts = () => transaction<Attempt[]>('attempts', 'readonly', (s) => s.getAll());
export const saveAttempt = (attempt: Attempt) =>
  transaction('attempts', 'readwrite', (s) => s.put(attempt));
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
