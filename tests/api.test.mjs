import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp, activities } from '../server/app.mjs';
import { gradeAttempt } from '../shared/grading.mjs';
import './security.test.mjs';
let base, server, db, cookie, device;
before(async () => {
  const app = createApp({ databasePath: ':memory:', staticPath: 'does-not-exist' });
  db = app.db;
  server = app.app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = 'http://127.0.0.1:' + server.address().port;
});
after(async () => {
  await new Promise((r) => server.close(r));
  db.close();
});
const request = async (path, options = {}) =>
  fetch(base + path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
const eventsFor = (a) =>
  a.tasks.map((t) => ({
    taskId: t.id,
    selected: t.answer,
    hintUsed: false,
    answeredAt: new Date().toISOString(),
  }));
function payload(id = 'attempt-one') {
  return {
    id,
    studentId: 'learner-ami',
    activityId: 'wash-hands',
    version: 1,
    startedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    events: eventsFor(activities[0]),
    points: 999,
  };
}
test('teacher endpoints reject unauthenticated requests', async () => {
  for (const route of ['/api/students', '/api/reports', '/api/activities'])
    assert.equal((await request(route)).status, 401);
});
test('wrong password fails and valid password sets an HttpOnly cookie', async () => {
  assert.equal(
    (
      await request('/api/session', {
        method: 'POST',
        body: JSON.stringify({ username: 'teacher', password: 'wrong' }),
      })
    ).status,
    401,
  );
  const r = await request('/api/session', {
    method: 'POST',
    body: JSON.stringify({ username: 'teacher', password: 'DailySteps2026!' }),
  });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('set-cookie'), /HttpOnly/);
  cookie = r.headers.get('set-cookie').split(';')[0];
});
test('origin check rejects cross-site writes', async () => {
  assert.equal(
    (
      await request('/api/students', {
        method: 'POST',
        headers: { Cookie: cookie, Origin: 'https://other.example' },
        body: JSON.stringify({ name: 'Test' }),
      })
    ).status,
    403,
  );
});
test('student validation rejects empty names and stores safe text', async () => {
  assert.equal(
    (
      await request('/api/students', {
        method: 'POST',
        headers: { Cookie: cookie },
        body: JSON.stringify({ name: ' ' }),
      })
    ).status,
    400,
  );
  const r = await request('/api/students', {
    method: 'POST',
    headers: { Cookie: cookie },
    body: JSON.stringify({ name: '<b>Alias</b>' }),
  });
  assert.equal(r.status, 201);
  assert.equal((await r.json()).name, '<b>Alias</b>');
});
test('device preparation returns assigned activities and scoped capability', async () => {
  const r = await request('/api/students/learner-ami/prepare', {
    method: 'POST',
    headers: { Cookie: cookie },
  });
  assert.equal(r.status, 200);
  device = await r.json();
  assert.equal(device.activities.length, 3);
  assert.ok(device.deviceToken);
});
test('learner token cannot access teacher reports or submit for another learner', async () => {
  assert.equal(
    (await request('/api/reports', { headers: { Authorization: 'Bearer ' + device.deviceToken } }))
      .status,
    401,
  );
  assert.equal(
    (
      await request('/api/attempts', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + device.deviceToken },
        body: JSON.stringify({ ...payload(), studentId: 'learner-ben' }),
      })
    ).status,
    403,
  );
});
test('incomplete and unknown version records are rejected', async () => {
  const p = payload();
  p.events = p.events.slice(0, 1);
  assert.equal(
    (
      await request('/api/attempts', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + device.deviceToken },
        body: JSON.stringify(p),
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request('/api/attempts', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + device.deviceToken },
        body: JSON.stringify({ ...payload(), version: 99 }),
      })
    ).status,
    403,
  );
});
test('server computes points and repeated upload is idempotent', async () => {
  const p = payload();
  const options = {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + device.deviceToken },
    body: JSON.stringify(p),
  };
  const r = await request('/api/attempts', options);
  assert.equal(r.status, 201);
  assert.equal((await r.json()).points, 10);
  const duplicate = await request('/api/attempts', options);
  assert.equal((await duplicate.json()).duplicate, true);
  const reports = await (await request('/api/reports', { headers: { Cookie: cookie } })).json();
  assert.equal(reports.length, 1);
  assert.equal(reports[0].points, 10);
});
test('reusing record ID with different content is a conflict', async () => {
  const previous = db.prepare('SELECT * FROM attempts WHERE id=?').get('attempt-one');
  const p = payload();
  p.events = JSON.parse(previous.events);
  p.events[0].hintUsed = true;
  assert.equal(
    (
      await request('/api/attempts', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + device.deviceToken },
        body: JSON.stringify(p),
      })
    ).status,
    409,
  );
});
test('first-try, retries and hinted task metrics have distinct definitions', () => {
  const a = activities[0],
    ev = eventsFor(a);
  ev.unshift({ taskId: a.tasks[0].id, selected: 'book', hintUsed: true });
  const g = gradeAttempt(a, ev);
  assert.equal(g.firstCorrect, 2);
  assert.equal(g.retries, 1);
  assert.equal(g.hints, 1);
  assert.equal(g.points, 10);
});
test('assignment changes revoke old device access', async () => {
  const r = await request('/api/students/learner-ami/assignments', {
    method: 'PUT',
    headers: { Cookie: cookie },
    body: JSON.stringify({ activityIds: ['wash-hands'] }),
  });
  assert.equal(r.status, 200);
  assert.equal(
    (
      await request('/api/attempts', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + device.deviceToken },
        body: JSON.stringify(payload('new-attempt')),
      })
    ).status,
    401,
  );
});
test('re-prepared device can upload offline attempt from historical assignment snapshot', async () => {
  const prep = await request('/api/students/learner-ami/prepare', {
    method: 'POST',
    headers: { Cookie: cookie },
  });
  assert.equal(prep.status, 200);
  const refreshedDevice = await prep.json();
  assert.deepEqual(
    refreshedDevice.activities.map((a) => a.id),
    ['wash-hands'],
  );

  const brush = activities.find((a) => a.id === 'brush-teeth');
  const offlineAttempt = {
    id: 'historical-snapshot-attempt',
    studentId: 'learner-ami',
    activityId: brush.id,
    version: brush.version,
    startedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    events: eventsFor(brush),
  };
  const options = {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + refreshedDevice.deviceToken },
    body: JSON.stringify(offlineAttempt),
  };
  const r = await request('/api/attempts', options);
  assert.equal(r.status, 201);
  assert.equal((await r.json()).points, 10);

  const dup = await request('/api/attempts', options);
  assert.equal(dup.status, 200);
  assert.equal((await dup.json()).duplicate, true);
});
test('device still rejects activity never distributed to that student', async () => {
  const created = await request('/api/students', {
    method: 'POST',
    headers: { Cookie: cookie },
    body: JSON.stringify({ name: 'Fresh Learner' }),
  });
  assert.equal(created.status, 201);
  const student = await created.json();
  assert.equal(
    (
      await request(`/api/students/${student.id}/assignments`, {
        method: 'PUT',
        headers: { Cookie: cookie },
        body: JSON.stringify({ activityIds: ['wash-hands'] }),
      })
    ).status,
    200,
  );
  const freshDevice = await (
    await request(`/api/students/${student.id}/prepare`, {
      method: 'POST',
      headers: { Cookie: cookie },
    })
  ).json();
  const brush = activities.find((a) => a.id === 'brush-teeth');
  const r = await request('/api/attempts', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + freshDevice.deviceToken },
    body: JSON.stringify({
      id: 'never-assigned-attempt',
      studentId: student.id,
      activityId: brush.id,
      version: brush.version,
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      events: eventsFor(brush),
    }),
  });
  assert.equal(r.status, 403);
});
test('logout invalidates server session', async () => {
  await request('/api/session', { method: 'DELETE', headers: { Cookie: cookie } });
  assert.equal((await request('/api/reports', { headers: { Cookie: cookie } })).status, 401);
});
import './offline.test.mjs';
