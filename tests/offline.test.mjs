import { describe, test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function createFakeIndexedDB() {
  const databases = new Map();

  function getOrCreateDb(name) {
    let record = databases.get(name);
    const upgraded = !record;
    if (!record) {
      record = { stores: new Map() };
      databases.set(name, record);
    }
    return { record, upgraded };
  }

  function makeDbHandle(record) {
    return {
      createObjectStore(storeName, options = {}) {
        if (!record.stores.has(storeName)) {
          record.stores.set(storeName, {
            keyPath: options.keyPath || null,
            data: new Map(),
          });
        }
        return {};
      },
      close() {},
      transaction(_storeNames, _mode = 'readonly') {
        let pending = 0;
        let finished = false;
        let scheduled = false;

        const tx = {
          oncomplete: null,
          onerror: null,
          onabort: null,
          error: null,
          objectStore(storeName) {
            const store = record.stores.get(storeName);
            if (!store) throw new Error(`Object store not found: ${storeName}`);
            return {
              get(key) {
                return enqueue(() => {
                  const v = store.data.get(key);
                  return v === undefined ? undefined : structuredClone(v);
                });
              },
              getAll() {
                return enqueue(() => [...store.data.values()].map((v) => structuredClone(v)));
              },
              put(value, key) {
                return enqueue(() => {
                  const resolvedKey = store.keyPath ? value[store.keyPath] : key;
                  store.data.set(resolvedKey, structuredClone(value));
                  return resolvedKey;
                });
              },
              delete(key) {
                return enqueue(() => {
                  store.data.delete(key);
                  return undefined;
                });
              },
            };
          },
        };

        function maybeComplete() {
          if (finished || pending > 0 || scheduled) return;
          scheduled = true;
          queueMicrotask(() => {
            scheduled = false;
            if (!finished && pending === 0) {
              finished = true;
              tx.oncomplete?.();
            }
          });
        }

        function enqueue(fn) {
          const req = { result: undefined, error: null, onsuccess: null, onerror: null };
          pending += 1;
          queueMicrotask(() => {
            try {
              req.result = fn();
              req.onsuccess?.();
            } catch (err) {
              req.error = err;
              tx.error = err;
              req.onerror?.();
              if (!finished) {
                finished = true;
                tx.onerror?.();
              }
            } finally {
              pending -= 1;
              maybeComplete();
            }
          });
          return req;
        }

        maybeComplete();
        return tx;
      },
    };
  }

  return {
    reset() {
      databases.clear();
    },
    open(name) {
      const req = { result: undefined, error: null, onupgradeneeded: null, onsuccess: null, onerror: null };
      queueMicrotask(() => {
        try {
          const { record, upgraded } = getOrCreateDb(name);
          const db = makeDbHandle(record);
          req.result = db;
          if (upgraded) req.onupgradeneeded?.();
          req.onsuccess?.();
        } catch (err) {
          req.error = err;
          req.onerror?.();
        }
      });
      return req;
    },
  };
}

function makeAttempt(overrides = {}) {
  const now = new Date().toISOString();
  return {
    id: 'attempt-1',
    studentId: 'learner-ami',
    activityId: 'wash-hands',
    version: 1,
    startedAt: now,
    completedAt: now,
    events: [],
    deviceToken: 'token-v1',
    syncState: 'pending',
    ...overrides,
  };
}

function makeActivity(id, version = 1, taskCount = 3) {
  return {
    id,
    version,
    title: id,
    description: id,
    category: 'test',
    icon: 'hands',
    duration: '1 min',
    color: 'sage',
    tasks: Array.from({ length: taskCount }, (_, i) => ({
      id: `${id}-task-${i}`,
      type: 'choice',
      prompt: `Task ${i}`,
      audio: 'wash-object',
      hint: 'hint',
      options: [],
      answer: 'a',
    })),
  };
}

function makeBundle(studentId, activities) {
  return {
    student: { id: studentId, name: studentId, avatar: 'leaf' },
    activities,
    deviceToken: `token-${studentId}`,
    expires: Date.now() + 3600000,
    preparedAt: new Date().toISOString(),
  };
}

describe('offline resilience (QA3)', () => {
  let fakeIdb;
  let originalIndexedDB;
  let originalFetch;
  let originalNavigatorDescriptor;
  let client;

  const setOnline = (value) => {
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: value },
      configurable: true,
    });
  };

  const jsonResponse = (status, body) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });

  before(async () => {
    originalIndexedDB = globalThis.indexedDB;
    originalFetch = globalThis.fetch;
    originalNavigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

    fakeIdb = createFakeIndexedDB();
    globalThis.indexedDB = fakeIdb;
    setOnline(true);

    const result = await build({
      stdin: {
        contents: `
          export { ApiError, api } from './src/api.ts';
          export {
            getAttempts,
            saveAttempt,
            updateAttemptSyncState,
            refreshStudentAttemptTokens,
            findDraftActivity,
            isDraftResumable,
            resolveDraftForPrepare,
          } from './src/storage.ts';
          export { syncAttempts, isPermanentSyncError } from './src/sync.ts';
        `,
        resolveDir: root,
        loader: 'ts',
      },
      bundle: true,
      format: 'esm',
      platform: 'browser',
      write: false,
    });

    const code = result.outputFiles[0].text;
    const url = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
    client = await import(url);
  });

  after(() => {
    globalThis.indexedDB = originalIndexedDB;
    globalThis.fetch = originalFetch;
    if (originalNavigatorDescriptor) {
      Object.defineProperty(globalThis, 'navigator', originalNavigatorDescriptor);
    } else {
      delete globalThis.navigator;
    }
  });

  beforeEach(() => {
    fakeIdb.reset();
    setOnline(true);
  });

  test('M1: permanent HTTP errors (400/401/403/409) mark attempt blocked and stop retries', async () => {
    for (const status of [400, 401, 403, 409]) {
      fakeIdb.reset();
      await client.saveAttempt(makeAttempt({ id: `perm-${status}` }));

      let calls = 0;
      globalThis.fetch = async () => {
        calls += 1;
        return jsonResponse(status, { error: `Permanent ${status}` });
      };

      await client.syncAttempts();
      let [stored] = await client.getAttempts();
      assert.equal(stored.syncState, 'blocked', `status ${status} should mark blocked`);
      assert.equal(stored.syncError, `Permanent ${status}`);
      assert.equal(calls, 1);

      // Subsequent timer-style sync runs must skip blocked attempts.
      await client.syncAttempts();
      await client.syncAttempts();
      assert.equal(calls, 1, `status ${status} must not be retried once blocked`);
    }
  });

  test('M1: blocked attempt does not prevent other pending attempts from syncing', async () => {
    await client.saveAttempt(makeAttempt({ id: 'a-blocked', syncState: 'blocked', syncError: 'Denied' }));
    await client.saveAttempt(makeAttempt({ id: 'a-pending', syncState: 'pending' }));

    const requestedIds = [];
    globalThis.fetch = async (_url, init) => {
      requestedIds.push(JSON.parse(init.body).id);
      return jsonResponse(201, { id: 'a-pending', duplicate: false, points: 10 });
    };

    await client.syncAttempts();
    assert.deepEqual(requestedIds, ['a-pending']);
    const attempts = new Map((await client.getAttempts()).map((a) => [a.id, a]));
    assert.equal(attempts.get('a-blocked').syncState, 'blocked');
    assert.equal(attempts.get('a-pending').syncState, 'synced');
  });

  test('M1: transient online 500 and offline network errors remain retryable', async () => {
    await client.saveAttempt(makeAttempt({ id: 'transient-500' }));
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      if (calls === 1) return jsonResponse(500, { error: 'Server busy' });
      return jsonResponse(201, { id: 'transient-500', duplicate: false, points: 10 });
    };

    await client.syncAttempts();
    let [stored] = await client.getAttempts();
    assert.equal(stored.syncState, 'error');

    await client.syncAttempts();
    [stored] = await client.getAttempts();
    assert.equal(stored.syncState, 'synced');
    assert.equal(stored.syncError, undefined);
    assert.equal(calls, 2);

    // Offline network failure keeps attempt in pending state.
    fakeIdb.reset();
    await client.saveAttempt(makeAttempt({ id: 'transient-offline' }));
    setOnline(false);
    globalThis.fetch = async () => {
      throw new TypeError('NetworkError');
    };
    await client.syncAttempts();
    [stored] = await client.getAttempts();
    assert.equal(stored.syncState, 'pending');

    setOnline(true);
    globalThis.fetch = async () =>
      jsonResponse(201, { id: 'transient-offline', duplicate: false, points: 10 });
    await client.syncAttempts();
    [stored] = await client.getAttempts();
    assert.equal(stored.syncState, 'synced');
  });

  test('M2: stale in-flight 401 does not overwrite a freshly refreshed deviceToken', async () => {
    await client.saveAttempt(
      makeAttempt({
        id: 'race-attempt',
        activityId: 'brush-teeth',
        deviceToken: 'old-token',
        syncState: 'pending',
      }),
    );

    let markStarted;
    const requestStarted = new Promise((r) => {
      markStarted = r;
    });
    let releaseOldRequest;
    const oldRequestGate = new Promise((r) => {
      releaseOldRequest = r;
    });

    globalThis.fetch = async (_url, init) => {
      const auth = init.headers.Authorization;
      if (auth === 'Bearer old-token') {
        markStarted();
        await oldRequestGate;
        return jsonResponse(401, { error: 'Token revoked.' });
      }
      if (auth === 'Bearer new-token') {
        return jsonResponse(201, { id: 'race-attempt', duplicate: false, points: 10 });
      }
      return jsonResponse(401, { error: 'Unexpected token.' });
    };

    const syncPromise = client.syncAttempts();
    await requestStarted;

    // While the old-token request is in flight, teacher re-prepares the device with new-token.
    const refreshed = await client.refreshStudentAttemptTokens('learner-ami', 'new-token');
    assert.equal(refreshed, 1);

    // Old request finishes with 401 after the token refresh.
    releaseOldRequest();
    await syncPromise;

    let [stored] = await client.getAttempts();
    assert.equal(stored.deviceToken, 'new-token');
    assert.equal(stored.syncState, 'pending');
    assert.equal(stored.syncError, undefined);

    // Next sync uses new-token and succeeds.
    await client.syncAttempts();
    [stored] = await client.getAttempts();
    assert.equal(stored.syncState, 'synced');
  });

  test('H2: refreshStudentAttemptTokens updates all unsynced attempts for target student only', async () => {
    await client.saveAttempt(
      makeAttempt({ id: 'ami-pending', activityId: 'wash-hands', deviceToken: 'old', syncState: 'pending' }),
    );
    await client.saveAttempt(
      makeAttempt({
        id: 'ami-blocked',
        activityId: 'brush-teeth',
        deviceToken: 'old',
        syncState: 'blocked',
        syncError: 'Revoked',
      }),
    );
    await client.saveAttempt(
      makeAttempt({ id: 'ami-synced', activityId: 'pack-bag', deviceToken: 'old', syncState: 'synced' }),
    );
    await client.saveAttempt(
      makeAttempt({
        id: 'ben-pending',
        studentId: 'learner-ben',
        activityId: 'wash-hands',
        deviceToken: 'ben-token',
        syncState: 'pending',
      }),
    );

    const updatedCount = await client.refreshStudentAttemptTokens('learner-ami', 'fresh-token');
    assert.equal(updatedCount, 2);

    const attempts = new Map((await client.getAttempts()).map((a) => [a.id, a]));
    assert.equal(attempts.get('ami-pending').deviceToken, 'fresh-token');
    assert.equal(attempts.get('ami-pending').syncState, 'pending');
    assert.equal(attempts.get('ami-blocked').deviceToken, 'fresh-token');
    assert.equal(attempts.get('ami-blocked').syncState, 'pending');
    assert.equal(attempts.get('ami-blocked').syncError, undefined);
    assert.equal(attempts.get('ami-synced').deviceToken, 'old');
    assert.equal(attempts.get('ami-synced').syncState, 'synced');
    assert.equal(attempts.get('ben-pending').deviceToken, 'ben-token');
    assert.equal(attempts.get('ben-pending').syncState, 'pending');
  });

  test('H1: stale drafts are discarded while valid resumable drafts remain protected', () => {
    const wash = makeActivity('wash-hands', 1, 3);
    const brush = makeActivity('brush-teeth', 1, 3);
    const bundleBoth = makeBundle('learner-ami', [wash, brush]);
    const bundleWashOnly = makeBundle('learner-ami', [wash]);
    const bundleBen = makeBundle('learner-ben', [wash]);

    const validDraft = {
      id: 'd1',
      studentId: 'learner-ami',
      activityId: 'brush-teeth',
      version: 1,
      startedAt: new Date().toISOString(),
      index: 1,
      events: [],
      hinted: [],
    };

    // Valid draft is resumable and blocks switching to another student.
    assert.equal(client.findDraftActivity(validDraft, bundleBoth)?.id, 'brush-teeth');
    assert.equal(client.isDraftResumable(validDraft, bundleBoth), true);
    assert.equal(client.resolveDraftForPrepare(validDraft, bundleBoth, bundleBoth), 'keep');
    assert.equal(client.resolveDraftForPrepare(validDraft, bundleBoth, bundleBen), 'block');

    // Removing the drafted activity invalidates the draft and allows discard.
    assert.equal(client.findDraftActivity(validDraft, bundleWashOnly), undefined);
    assert.equal(client.isDraftResumable(validDraft, bundleWashOnly), false);
    assert.equal(client.resolveDraftForPrepare(validDraft, bundleBoth, bundleWashOnly), 'discard');
    assert.equal(client.resolveDraftForPrepare(validDraft, bundleWashOnly, bundleBen), 'discard');

    // Version mismatch, out-of-bounds index, and student mismatch are all treated as stale.
    assert.equal(client.isDraftResumable({ ...validDraft, version: 2 }, bundleBoth), false);
    assert.equal(client.isDraftResumable({ ...validDraft, index: 99 }, bundleBoth), false);
    assert.equal(client.isDraftResumable({ ...validDraft, studentId: 'learner-ben' }, bundleBoth), false);
    assert.equal(client.resolveDraftForPrepare(undefined, bundleBoth, bundleBen), 'keep');
  });
});
