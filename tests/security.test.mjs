import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { createHash, randomBytes, scryptSync } from 'node:crypto';
import { createApp, activities } from '../server/app.mjs';

function startTestServer(options = {}) {
  const { app, db } = createApp({
    databasePath: ':memory:',
    staticPath: 'does-not-exist',
    ...options,
  });
  const server = app.listen(0, '127.0.0.1');
  return new Promise((resolve) => {
    server.once('listening', () => {
      resolve({
        db,
        server,
        port: server.address().port,
        base: 'http://127.0.0.1:' + server.address().port,
        close: async () => {
          await new Promise((r) => server.close(r));
          db.close();
        },
      });
    });
  });
}

function rawRequest(port, path, { method = 'GET', headers = {}, body } = {}) {
  const payload = body === undefined ? undefined : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(payload !== undefined ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...headers,
        },
      },
      (res) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          let json;
          try {
            json = data ? JSON.parse(data) : undefined;
          } catch {
            json = undefined;
          }
          resolve({ status: res.statusCode, headers: res.headers, json, text: data });
        });
      },
    );
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

const eventsFor = (a) =>
  a.tasks.map((t) => ({
    taskId: t.id,
    selected: t.answer,
    hintUsed: false,
    answeredAt: new Date().toISOString(),
  }));

test('QA5: expired device capability is rejected with 401', async () => {
  const env = await startTestServer();
  try {
    const login = await rawRequest(env.port, '/api/session', {
      method: 'POST',
      body: { username: 'teacher', password: 'DailySteps2026!' },
    });
    assert.equal(login.status, 200);
    const cookie = login.headers['set-cookie'][0].split(';')[0];

    const prep = await rawRequest(env.port, '/api/students/learner-ami/prepare', {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    assert.equal(prep.status, 200);
    const { deviceToken } = prep.json;
    const tokenHash = createHash('sha256').update(deviceToken).digest('hex');
    env.db
      .prepare('UPDATE devices SET expires=? WHERE token_hash=?')
      .run(Date.now() - 1000, tokenHash);

    const res = await rawRequest(env.port, '/api/attempts', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + deviceToken },
      body: {
        id: 'expired-attempt-test',
        studentId: 'learner-ami',
        activityId: 'wash-hands',
        version: 1,
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        events: eventsFor(activities[0]),
      },
    });
    assert.equal(res.status, 401);
    assert.match(res.json.error, /expired/i);
  } finally {
    await env.close();
  }
});

test('H3: TRUST_PROXY=1 allows HTTPS reverse-proxy same-origin writes and blocks cross-origin', async () => {
  const proxied = await startTestServer({ trustProxy: '1' });
  const direct = await startTestServer({ trustProxy: '' });
  try {
    const sameOrigin = await rawRequest(proxied.port, '/api/session', {
      method: 'POST',
      headers: {
        Host: 'steps.example',
        Origin: 'https://steps.example',
        'X-Forwarded-Proto': 'https',
      },
      body: { username: 'teacher', password: 'DailySteps2026!' },
    });
    assert.equal(sameOrigin.status, 200);

    const crossOrigin = await rawRequest(proxied.port, '/api/session', {
      method: 'POST',
      headers: {
        Host: 'steps.example',
        Origin: 'https://evil.example',
        'X-Forwarded-Proto': 'https',
      },
      body: { username: 'teacher', password: 'DailySteps2026!' },
    });
    assert.equal(crossOrigin.status, 403);

    const untrusted = await rawRequest(direct.port, '/api/session', {
      method: 'POST',
      headers: {
        Host: `127.0.0.1:${direct.port}`,
        Origin: `https://127.0.0.1:${direct.port}`,
        'X-Forwarded-Proto': 'https',
      },
      body: { username: 'teacher', password: 'DailySteps2026!' },
    });
    assert.equal(untrusted.status, 403);
  } finally {
    await proxied.close();
    await direct.close();
  }
});

test('L3: GET /api/session returns authenticated teacher username from database', async () => {
  const env = await startTestServer();
  try {
    const salt = randomBytes(16).toString('hex');
    const password = 'AssistantPassword2026!';
    env.db
      .prepare('INSERT INTO teachers VALUES(?,?,?,?)')
      .run('teacher-assistant', 'assistant', salt, scryptSync(password, salt, 64).toString('hex'));

    const login = await rawRequest(env.port, '/api/session', {
      method: 'POST',
      body: { username: 'assistant', password },
    });
    assert.equal(login.status, 200);
    const cookie = login.headers['set-cookie'][0].split(';')[0];

    const session = await rawRequest(env.port, '/api/session', {
      headers: { Cookie: cookie },
    });
    assert.equal(session.status, 200);
    assert.deepEqual(session.json, { username: 'assistant' });
  } finally {
    await env.close();
  }
});

test('L8: non-string learner name returns 400 instead of 500', async () => {
  const env = await startTestServer();
  try {
    const login = await rawRequest(env.port, '/api/session', {
      method: 'POST',
      body: { username: 'teacher', password: 'DailySteps2026!' },
    });
    assert.equal(login.status, 200);
    const cookie = login.headers['set-cookie'][0].split(';')[0];

    for (const badName of [12345, ['Ami'], { text: 'Ami' }, null]) {
      const res = await rawRequest(env.port, '/api/students', {
        method: 'POST',
        headers: { Cookie: cookie },
        body: { name: badName },
      });
      assert.equal(res.status, 400);
    }
  } finally {
    await env.close();
  }
});

test('L1: server/index.mjs exits non-zero without printing ready when port is in use', async () => {
  const blocker = net.createServer();
  await new Promise((resolve) => blocker.listen(0, '127.0.0.1', resolve));
  const busyPort = blocker.address().port;
  try {
    const result = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, ['server/index.mjs'], {
        env: {
          ...process.env,
          PORT: String(busyPort),
          HOST: '127.0.0.1',
          DATABASE_PATH: ':memory:',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let stdout = '';
      let stderr = '';
      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      child.stdout.on('data', (d) => (stdout += d));
      child.stderr.on('data', (d) => (stderr += d));
      child.on('error', reject);
      child.on('close', (code) => resolve({ code, stdout, stderr }));
    });
    assert.notEqual(result.code, 0);
    assert.equal(result.stdout.includes('is ready'), false);
    assert.match(result.stderr, /already in use/i);
  } finally {
    await new Promise((resolve) => blocker.close(resolve));
  }
});
