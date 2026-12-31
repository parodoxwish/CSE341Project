// Member 4 checks: timing card, Save assignments and safe CSV export. Run `npm run build` first.
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { createApp } from '../server/app.mjs';

const KEY = 'dailysteps-timings-v1';
const check = (name) => console.log('PASS ' + name);

// 1. Timing storage and figures, without a browser.
const memory = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => memory.set(k, v),
    removeItem: (k) => memory.delete(k),
  },
});
const vite = await createServer({
  server: { middlewareMode: true, ws: false },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const t = await vite.ssrLoadModule('/src/timings.ts');
  for (let i = 1; i <= 105; i++)
    t.recordTiming({ visualMs: i, audioMs: i % 2 ? null : i, at: new Date().toISOString() });
  const saved = t.readTimings();
  assert.equal(saved.length, 100);
  assert.equal(saved[0].visualMs, 6);
  check('only the latest 100 timings are kept');
  assert.deepEqual(t.summarise([10, null, 30, 20, null]), {
    count: 3,
    median: 20,
    p95: 30,
    max: 30,
  });
  assert.equal(t.summarise([null, null]), null);
  check('sound-off answers are left out of the figures, not counted as 0 ms');
  memory.set(KEY, '{broken');
  assert.deepEqual(t.readTimings(), []);
  check('damaged timing data is ignored safely');
} finally {
  await vite.close();
}

// 2. Teacher screens in a real browser.
const { app, db } = createApp({ databasePath: ':memory:' });
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
  headless: true,
});
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const assigned = () =>
    db
      .prepare('SELECT activity_id FROM assignments WHERE student_id=? ORDER BY activity_id')
      .all('learner-ami')
      .map((r) => r.activity_id);
  const audit = async () =>
    assert.deepEqual(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze()
      ).violations.map((v) => v.id),
      [],
    );

  db.prepare('UPDATE students SET name=? WHERE id=?').run('=1+1', 'learner-ben');
  db.prepare('INSERT INTO attempts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
    'csv-check',
    'learner-ben',
    assigned()[0],
    1,
    '2026-12-27T00:00:00.000Z',
    '2026-12-27T00:01:00.000Z',
    3,
    3,
    0,
    0,
    10,
    '[]',
    '2026-12-27T00:01:00.000Z',
  );

  await page.goto('http://127.0.0.1:' + server.address().port);
  await button('Open teacher workspace').click();
  await page.getByLabel('Password', { exact: true }).fill('DailySteps2026!');
  await button('Sign in').click();
  await page.locator('#learner-select').selectOption('learner-ami');

  let requests = 0,
    fail = true;
  await page.route('**/api/students/*/assignments', async (route) => {
    requests++;
    if (fail) return route.abort();
    await new Promise((r) => setTimeout(r, 400)); // the delay that exposed the original bug
    await route.continue();
  });
  const group = page.getByRole('group', { name: 'Assigned activities for Ami' });
  const boxes = group.getByRole('checkbox'),
    save = button('Save assignments for Ami');
  const before = assigned();
  assert.equal(before.length, 3);

  await button('Learners').click();
  await button('Ami').click();
  assert.ok(await save.isDisabled());
  await boxes.nth(0).click();
  assert.ok(await save.isEnabled());
  await boxes.nth(0).click();
  assert.ok(await save.isDisabled());
  check('Save assignments is available only when ticks have changed');

  await boxes.nth(0).click();
  await boxes.nth(1).click();
  assert.equal(requests, 0);
  await audit();
  await button('Overview').click();
  assert.ok(await button('Prepare this device').isDisabled());
  await page.getByText('Ami has unsaved ticks. Save assignments in Learners first.').waitFor();
  await audit();
  check('Prepare is blocked with a hint while ticks are unsaved');

  await button('Learners').click();
  await save.click();
  await page.getByRole('alert').waitFor();
  assert.deepEqual(assigned(), before);
  assert.equal(await boxes.nth(0).isChecked(), false);
  assert.ok(await save.isEnabled());
  check('a failed save keeps the ticks so the teacher can try again');

  fail = false;
  requests = 0;
  await save.click();
  await page.getByText(/^Assignments saved\./).waitFor();
  assert.equal(requests, 1);
  assert.equal(assigned().length, 1);
  assert.deepEqual(
    [
      await boxes.nth(0).isChecked(),
      await boxes.nth(1).isChecked(),
      await boxes.nth(2).isChecked(),
    ],
    [false, false, true],
  );
  check('two quick changes are saved together in one request');

  await boxes.nth(0).click();
  await button('Overview').click();
  await page.locator('#learner-select').selectOption('learner-kai');
  await page.getByText('Unsaved activity ticks were cleared.').waitFor();
  await page.locator('#learner-select').selectOption('learner-ami');
  assert.ok(await button('Prepare this device').isEnabled());
  await button('Learners').click();
  assert.equal(await boxes.nth(0).isChecked(), false);
  check('switching learner clears unsaved ticks and says so');

  await button('Practice reports').click();
  assert.equal(await page.getByRole('cell', { name: 'Not measured' }).count(), 2);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button('Export CSV').click(),
  ]);
  const csv = readFileSync(await download.path(), 'utf8');
  assert.ok(csv.includes(`"'=1+1"`));
  assert.ok(!csv.includes('"=1+1"'));
  check('CSV export does not let a learner name run as a formula');

  // Learner progress and renaming (M12). Ben has the one stored record.
  const progress = page.getByRole('table', { name: 'Practice totals for each learner' });
  assert.match(
    await progress.getByRole('row', { name: /^=1\+1/ }).innerText(),
    /1\s+100%\s+10\s+\d+ Dec 2026/,
  );
  assert.match(await progress.getByRole('row', { name: /^Ami/ }).innerText(), /No practice yet/);
  await page.locator('#report-student').selectOption('learner-ami');
  assert.equal(await progress.getByRole('row').count(), 2);
  await page.locator('#report-student').selectOption('all');
  await audit();
  check('progress summary shows totals for each learner and follows the filter');

  const nameOf = (id) => db.prepare('SELECT name FROM students WHERE id=?').get(id).name;
  await button('Learners').click();
  await boxes.nth(0).click();
  await button('Rename Ami').click();
  const nameBox = page.getByLabel('New name for Ami');
  assert.ok(await nameBox.evaluate((e) => e === document.activeElement));
  assert.ok(await button('Save name').isDisabled());
  await nameBox.fill('Wrong');
  await nameBox.press('Escape');
  assert.ok(await button('Rename Ami').evaluate((e) => e === document.activeElement));
  assert.equal(nameOf('learner-ami'), 'Ami');
  await button('Rename Ami').click();
  await nameBox.fill('  Amira  ');
  await audit();
  await page.route('**/api/students/learner-ami', (route) => route.abort());
  await button('Save name').click();
  await page.getByRole('alert').waitFor();
  assert.equal(await nameBox.inputValue(), '  Amira  ');
  await page.unroute('**/api/students/learner-ami');
  await button('Save name').click();
  await page.getByText(/^Name saved\./).waitFor();
  assert.equal(nameOf('learner-ami'), 'Amira');
  assert.ok(await button('Save assignments for Amira').isEnabled());
  await page
    .getByRole('group', { name: 'Assigned activities for Amira' })
    .getByRole('checkbox')
    .nth(0)
    .click();
  check('a learner can be renamed without losing unsaved ticks');

  const rename = (id, name) =>
    page.evaluate(
      async ([id, name]) =>
        (
          await fetch('/api/students/' + id, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name }),
          })
        ).status,
      [id, name],
    );
  for (const bad of ['   ', 'x'.repeat(41), 7, null])
    assert.equal(await rename('learner-ami', bad), 400);
  assert.equal(await rename('no-such-learner', 'Name'), 404);
  const signedOut = await fetch(page.url() + 'api/students/learner-ami', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: '{"name":"Name"}',
  });
  assert.equal(signedOut.status, 401);
  assert.equal(nameOf('learner-ami'), 'Amira');
  check('the server rejects invalid names, unknown learners and signed-out requests');

  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [
      KEY,
      JSON.stringify([
        { visualMs: 20, audioMs: null, at: '2026-12-27T00:00:00.000Z' },
        { visualMs: 30, audioMs: 130, at: '2026-12-27T00:00:01.000Z' },
      ]),
    ],
  );
  await button('Overview').click();
  await button('Practice reports').click();
  const row = (name) => page.getByRole('row', { name: new RegExp('^' + name) });
  assert.match(await row('Visual').innerText(), /2\s+25\.0 ms\s+30\.0 ms\s+30\.0 ms\s+All under/);
  assert.match(await row('Audio').innerText(), /1\s+130\.0 ms.*Some at or over 100 ms/s);
  await page.getByText(/Browser estimate, does not include speaker delay/).waitFor();
  await audit();
  if (process.env.SCREENSHOT)
    await page.screenshot({ path: process.env.SCREENSHOT, fullPage: true });
  await page.setViewportSize({ width: 375, height: 800 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  check('card shows visual and audio separately, including results over 100 ms');

  await button('Clear timings').click();
  assert.equal(await page.getByRole('cell', { name: 'Not measured' }).count(), 2);
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), KEY), null);
  check('Clear timings removes the stored results');

  // 3. Real answers recorded by the learner screen.
  const stored = (p) => p.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]'), KEY);
  const waitForStored = (p, count) =>
    p.waitForFunction(
      ([key, n]) => JSON.parse(localStorage.getItem(key) || '[]').length === n,
      [KEY, count],
    );
  const startLearning = async (p) => {
    const press = (name) => p.getByRole('button', { name, exact: true }).click();
    await press('Overview');
    await p.locator('#learner-select').selectOption('learner-kai');
    await press('Prepare this device');
    await press('Start learning');
    await p.getByRole('button', { name: /^Wash my hands/ }).click();
  };
  // A wrong answer keeps the same question open, so it can be repeated.
  const answer = (p, name) => p.getByRole('button', { name, exact: true }).click();
  await page.setViewportSize({ width: 1280, height: 900 });
  await startLearning(page);
  await answer(page, 'Book');
  await waitForStored(page, 1);
  assert.equal((await stored(page))[0].audioMs, null);
  check('an answer with sound off records visual time and no audio time');

  await button('Sound off').click();
  const fetched = [];
  page.on('request', (r) => r.url().includes('/audio/') && fetched.push(r.url()));
  for (let n = 2; n <= 21; n++) {
    await answer(page, 'Book');
    await waitForStored(page, n);
  }
  await answer(page, 'Soap');
  await waitForStored(page, 22);
  const timings = (await stored(page)).slice(1);
  assert.ok(timings.every((v) => v.visualMs > 0 && v.audioMs > 0));
  assert.deepEqual(fetched, []);
  check('answers with sound on record a real audio start, without fetching the sound again');
  const list = (key) =>
    timings
      .map((v) => v[key])
      .sort((a, b) => a - b)
      .map((v) => v.toFixed(1));
  for (const key of ['visualMs', 'audioMs'])
    console.log(`INFO ${key} median ${list(key)[10]}, max ${list(key).at(-1)} (21 answers)`);

  // Sound files that cannot load must not stop practice or look like a fast result.
  const broken = await browser.newContext({ serviceWorkers: 'block' });
  await broken.route('**/audio/try-again.wav', (route) => route.abort());
  const silent = await broken.newPage();
  silent.setDefaultTimeout(10000);
  silent.on('pageerror', (e) => errors.push(e.message));
  await silent.goto(page.url());
  await silent.getByRole('button', { name: 'Open teacher workspace' }).click();
  await silent.getByLabel('Password', { exact: true }).fill('DailySteps2026!');
  await silent.getByRole('button', { name: 'Sign in', exact: true }).click();
  await silent.getByRole('button', { name: 'Sound off', exact: true }).click();
  await startLearning(silent);
  await answer(silent, 'Book');
  await waitForStored(silent, 1);
  assert.equal((await stored(silent))[0].audioMs, null);
  await answer(silent, 'Soap');
  await silent.getByRole('button', { name: 'Continue', exact: true }).waitFor();
  check('a sound that cannot play is recorded as not measured and practice continues');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  db.close();
}
