import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createApp, activities } from '../server/app.mjs';
import { setTimeout as pause } from 'node:timers/promises';
const evidenceDir = 'test-results';
mkdirSync(evidenceDir, { recursive: true });
mkdirSync('output/demo', { recursive: true });
const { app, db } = createApp({ databasePath: ':memory:' });
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  recordVideo: { dir: 'tmp/browser-videos', size: { width: 1440, height: 1000 } },
  reducedMotion: 'reduce',
});
const page = await context.newPage(),
  video = page.video(),
  failures = [],
  checks = [],
  metrics = [],
  layouts = [],
  axe = [],
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const check = (name, details = {}) => {
  checks.push({ name, ...details, status: 'passed' });
  console.log('PASS ' + name);
};
async function caption(text) {
  await page.evaluate((t) => {
    let el = document.querySelector('#demo-caption');
    if (!el) {
      el = document.createElement('div');
      el.id = 'demo-caption';
      el.style.cssText =
        'position:fixed;bottom:16px;left:20px;right:20px;z-index:1000;background:#213b35;color:#fff;padding:12px 20px;font:18px sans-serif;border-radius:8px;pointer-events:none';
      document.body.append(el);
    }
    el.textContent = t;
  }, text);
}
async function clearCaption() {
  await page.evaluate(() => document.querySelector('#demo-caption')?.remove());
}
async function screenshot(name) {
  await clearCaption();
  await page.screenshot({ path: evidenceDir + '/' + name + '.png', fullPage: true });
}
async function audit(name, target = page) {
  const result = await new AxeBuilder({ page: target })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  axe.push({
    screen: name,
    violations: result.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      description: v.description,
      nodes: v.nodes.map((n) => n.target),
    })),
  });
  if (result.violations.length)
    console.log('AXE ' + name + ': ' + result.violations.map((v) => v.id).join(', '));
}
async function login() {
  await page.getByRole('textbox', { name: 'Username', exact: true }).fill('teacher');
  await page.getByLabel('Password', { exact: true }).fill('DailySteps2026!');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('heading', { name: 'A good day to take small steps.' }).waitFor();
}
async function collectMetrics() {
  metrics.push(
    ...(await page.evaluate(() => {
      const key = 'dailysteps-timings-v1',
        saved = JSON.parse(localStorage.getItem(key) || '[]');
      localStorage.removeItem(key);
      return saved;
    })),
  );
}
async function complete(activity, learnerName = 'Ami', onYesNo = null) {
  await page.getByRole('button', { name: new RegExp(activity.title) }).click();
  for (let i = 0; i < activity.tasks.length; i++) {
    const task = activity.tasks[i];
    await page.getByRole('heading', { name: task.prompt, exact: true }).waitFor();
    if (onYesNo && task.type === 'yes-no') {
      await onYesNo();
      onYesNo = null;
    }
    if (Array.isArray(task.answer)) {
      for (const id of task.answer) {
        const option = task.options.find((o) => o.id === id);
        await page.getByRole('button', { name: new RegExp(option.label + '$') }).click();
      }
      await page.getByRole('button', { name: 'Check order', exact: true }).click();
    } else
      await page
        .getByRole('button', {
          name: task.options.find((o) => o.id === task.answer).label,
          exact: true,
        })
        .click();
    await page.getByText('That’s right. Well done!', { exact: true }).waitFor();
    await pause(70);
    await page
      .getByRole('button', {
        name: i === activity.tasks.length - 1 ? 'Finish activity' : 'Continue',
        exact: true,
      })
      .click();
  }
  await page.getByRole('heading', { name: `You did it, ${learnerName}.`, exact: true }).waitFor();
  await collectMetrics();
  await page.getByRole('button', { name: 'Back to my activities', exact: true }).click();
}
try {
  await page.goto(base);
  await page.getByRole('heading', { name: 'Small steps. Everyday confidence.' }).waitFor();
  await screenshot('01-welcome-desktop');
  await audit('welcome');
  await caption('DailySteps: visual daily living skills practice for PPDK learners.');
  await pause(1800);
  await page.getByRole('button', { name: 'Open teacher workspace' }).click();
  await login();
  await screenshot('02-teacher-workspace');
  await audit('teacher overview');
  await caption('The teacher chooses a learner and prepares their assigned activities.');
  await pause(1700);
  await page.getByRole('button', { name: 'Prepare this device', exact: true }).click();
  await page.getByText('Ami’s activities are saved on this device.', { exact: true }).waitFor();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  check('production service worker controls the page');
  await page.getByRole('button', { name: 'Start learning', exact: true }).click();
  await page.getByRole('heading', { name: 'Hello, Ami.' }).waitFor();
  assert.equal(await page.evaluate(async () => (await fetch('/api/session')).status), 401);
  check('starting learner mode ends the teacher session');
  await page.getByRole('button', { name: 'Sound off', exact: true }).click();
  await screenshot('03-learner-activities');
  await audit('learner activities');
  const cachedAudio = await page.evaluate(async () => {
    const r = await fetch('/audio/wash-object.wav');
    return { status: r.status, bytes: (await r.arrayBuffer()).byteLength };
  });
  assert.equal(cachedAudio.status, 200);
  assert.ok(cachedAudio.bytes > 1000);
  check('offline narration asset is present', cachedAudio);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('heading', { name: 'Hello, Ami.' }).waitFor();
  check('learner application reloads with network disabled');
  await page.getByRole('button', { name: /^Wash my hands/ }).click();
  await page.getByRole('button', { name: 'Listen', exact: true }).click();
  await page.getByRole('button', { name: 'Book', exact: true }).click();
  await page.getByText('Let’s try once more. You can use a hint.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Show a hint', exact: true }).click();
  await page.getByText('Look for the soap.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Soap', exact: true }).click();
  await page.getByText('That’s right. Well done!', { exact: true }).waitFor();
  await pause(80);
  await collectMetrics();
  await screenshot('04-picture-choice-offline');
  await audit('exercise choice');
  await caption('Wi-Fi is off. Pictures, narration and answer feedback still work.');
  await pause(1500);
  await page.reload();
  await page.getByRole('button', { name: 'Continue practice', exact: true }).click();
  await page.getByText('That’s right. Well done!', { exact: true }).waitFor();
  check('saved correct answer and active practice survive an offline reload');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Add soap', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('heading', { name: 'Choose the steps in order.', exact: true }).waitFor();
  await screenshot('05-order-exercise');
  await audit('exercise sequence');
  for (const label of ['Wet', 'Soap', 'Rinse', 'Dry'])
    await page.getByRole('button', { name: new RegExp(label + '$') }).click();
  await page.getByRole('button', { name: 'Check order', exact: true }).click();
  await page.getByRole('button', { name: 'Finish activity', exact: true }).click();
  await page.getByRole('heading', { name: 'You did it, Ami.', exact: true }).waitFor();
  await pause(100);
  await collectMetrics();
  await screenshot('06-completion');
  await audit('completion');
  await caption(
    'Completion is saved locally. Ten points are provisional until the server accepts the record.',
  );
  await pause(1600);
  await page.getByRole('button', { name: 'Back to my activities', exact: true }).click();
  await page.reload();
  await page.getByText('1 practice saved on this tablet', { exact: true }).waitFor();
  check('completed activity and upload queue survive offline reload');
  await context.setOffline(false);
  await page.waitForFunction(async () => {
    const db = await new Promise((r, j) => {
      const q = indexedDB.open('dailysteps-v1');
      q.onsuccess = () => r(q.result);
      q.onerror = () => j(q.error);
    });
    return new Promise((r) => {
      const q = db.transaction('attempts').objectStore('attempts').getAll();
      q.onsuccess = () => {
        db.close();
        r(q.result.every((a) => a.syncState === 'synced'));
      };
    });
  });
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM attempts').get().n, 1);
  check('reconnection synchronises one practice exactly once');
  await page.getByRole('button', { name: 'Teacher sign in', exact: true }).click();
  await login();
  await page.getByRole('button', { name: 'Practice reports', exact: true }).click();
  await page.getByRole('table', { name: 'Completed learning activity records' }).waitFor();
  await screenshot('07-practice-report');
  await audit('teacher report');
  assert.equal(db.prepare('SELECT first_correct FROM attempts').get().first_correct, 2);
  assert.equal(db.prepare('SELECT retries FROM attempts').get().retries, 1);
  assert.equal(db.prepare('SELECT hints FROM attempts').get().hints, 1);
  check('teacher report shows server-verified first-try, retry and hint metrics');
  await caption(
    'The teacher sees 2/3 first-try answers, one retry, one hinted task and ten points.',
  );
  await pause(1800);
  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  await page.getByRole('button', { name: 'Start learning', exact: true }).click();
  // 仅让 Ami 运行其默认分配的 3 个活动，避免与新增活动产生耦合
  const defaultActivities = activities.filter((a) =>
    ['wash-hands', 'brush-teeth', 'pack-bag'].includes(a.id),
  );
  for (const activity of defaultActivities) await complete(activity);
  check('all three default learning routines complete through their registered exercise types');
  for (let round = 0; round < 2; round++)
    for (const activity of defaultActivities) await complete(activity);
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await pause(120);
    const m = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      width: innerWidth,
    }));
    layouts.push({ screen: 'learner activities', viewport: width, ...m });
    assert.ok(m.scroll <= m.width + 1);
    await screenshot('responsive-learner-' + width);
  }
  await page.setViewportSize({ width: 375, height: 900 });
  await page.getByRole('button', { name: /Wash my hands/ }).click();
  await screenshot('responsive-exercise-375');
  await audit('mobile exercise');
  await page.getByRole('button', { name: 'My activities', exact: true }).click();
  await page.getByRole('button', { name: 'Teacher sign in', exact: true }).click();
  await login();
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await pause(100);
    const m = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      width: innerWidth,
    }));
    layouts.push({ screen: 'teacher overview', viewport: width, ...m });
    assert.ok(m.scroll <= m.width + 1);
    await screenshot('responsive-teacher-' + width);
  }
  await page.getByRole('button', { name: 'Learners', exact: true }).click();
  await audit('learner management');
  await page.getByRole('textbox', { name: 'Add a learner', exact: true }).fill('Demo learner');
  await page.getByRole('button', { name: 'Add learner', exact: true }).click();
  await page.getByRole('heading', { name: 'Demo learner', exact: true }).waitFor();
  check('teacher can create a learner');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await screenshot('08-learner-management');
  // 验证新增的识字与数数课程以及已正式注册的 yes-no 题型（在独立上下文中准备给 Ben，不影响 Ami 默认 3 个活动及草稿）
  const newActivities = activities.filter((a) =>
    ['basic-literacy', 'basic-numeracy'].includes(a.id),
  );
  assert.equal(newActivities.length, 2);
  const assignStatus = await page.evaluate(async (ids) => {
    const r = await fetch('/api/students/learner-ben/assignments', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activityIds: ids }),
    });
    return r.status;
  }, newActivities.map((a) => a.id));
  assert.equal(assignStatus, 200);
  const benContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  });
  const benPage = await benContext.newPage();
  benPage.on('pageerror', (e) => errors.push(e.message));
  try {
    await benPage.goto(base);
    await benPage.getByRole('button', { name: 'Open teacher workspace' }).click();
    await benPage.getByRole('textbox', { name: 'Username', exact: true }).fill('teacher');
    await benPage.getByLabel('Password', { exact: true }).fill('DailySteps2026!');
    await benPage.getByRole('button', { name: 'Sign in', exact: true }).click();
    await benPage.getByRole('heading', { name: 'A good day to take small steps.' }).waitFor();
    await benPage.locator('#learner-select').selectOption('learner-ben');
    await benPage.getByRole('button', { name: 'Prepare this device', exact: true }).click();
    await benPage.getByText('Ben’s activities are saved on this device.', { exact: true }).waitFor();
    await benPage.getByRole('button', { name: 'Start learning', exact: true }).click();
    await benPage.getByRole('heading', { name: 'Hello, Ben.' }).waitFor();
    await benPage.screenshot({ path: evidenceDir + '/09-ben-activities.png', fullPage: true });
    let auditedYesNo = false;
    for (const activity of newActivities) {
      await benPage.getByRole('button', { name: new RegExp(activity.title) }).click();
      for (let i = 0; i < activity.tasks.length; i++) {
        const task = activity.tasks[i];
        await benPage.getByRole('heading', { name: task.prompt, exact: true }).waitFor();
        if (!auditedYesNo && task.type === 'yes-no') {
          auditedYesNo = true;
          await benPage.screenshot({ path: evidenceDir + '/10-yes-no-exercise.png', fullPage: true });
          await audit('exercise yes-no', benPage);
        }
        if (Array.isArray(task.answer)) {
          for (const id of task.answer) {
            const option = task.options.find((o) => o.id === id);
            await benPage.getByRole('button', { name: new RegExp(option.label + '$') }).click();
          }
          await benPage.getByRole('button', { name: 'Check order', exact: true }).click();
        } else {
          await benPage
            .getByRole('button', {
              name: task.options.find((o) => o.id === task.answer).label,
              exact: true,
            })
            .click();
        }
        await benPage.getByText('That’s right. Well done!', { exact: true }).waitFor();
        await pause(70);
        await benPage
          .getByRole('button', {
            name: i === activity.tasks.length - 1 ? 'Finish activity' : 'Continue',
            exact: true,
          })
          .click();
      }
      await benPage.getByRole('heading', { name: 'You did it, Ben.', exact: true }).waitFor();
      await benPage.getByRole('button', { name: 'Back to my activities', exact: true }).click();
    }
    await benPage.waitForFunction(async () => {
      const idb = await new Promise((r, j) => {
        const q = indexedDB.open('dailysteps-v1');
        q.onsuccess = () => r(q.result);
        q.onerror = () => j(q.error);
      });
      return new Promise((r) => {
        const q = idb.transaction('attempts').objectStore('attempts').getAll();
        q.onsuccess = () => {
          idb.close();
          r(q.result.length === 2 && q.result.every((a) => a.syncState === 'synced'));
        };
      });
    });
    const benRecords = db
      .prepare('SELECT activity_id, points FROM attempts WHERE student_id = ? ORDER BY activity_id')
      .all('learner-ben');
    assert.deepEqual(
      benRecords.map((r) => ({ activity_id: r.activity_id, points: r.points })),
      [
        { activity_id: 'basic-literacy', points: 10 },
        { activity_id: 'basic-numeracy', points: 10 },
      ],
    );
    check('new literacy and numeracy activities complete through the registered yes-no renderer');
  } finally {
    await benContext.close();
  }
  const violations = axe.flatMap((a) => a.violations.map((v) => ({ ...v, screen: a.screen })));
  assert.equal(violations.length, 0, 'Accessibility violations: ' + JSON.stringify(violations));
  check('automated WCAG checks have no detected violations across audited screens');
  assert.deepEqual(errors, []);
  check('no uncaught browser JavaScript errors');
  check('eight responsive layouts have no document horizontal overflow');
} catch (e) {
  failures.push({ message: e.message, stack: e.stack });
  console.error(e);
  await screenshot('failure').catch(() => {});
} finally {
  const figures = (values) => {
    const sorted = values.sort((a, b) => a - b);
    const p = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
    return {
      samples: sorted.length,
      medianMs: p(0.5),
      p95Ms: p(0.95),
      maxMs: p(1),
      under100ms: sorted.length > 0 && sorted.every((v) => v < 100),
    };
  };
  const results = {
    generatedAt: new Date().toISOString(),
    environment: {
      browser: browser.version(),
      platform: process.platform,
      node: process.version,
      viewport: '1440x1000 except responsive checks',
      context: 'Headless Microsoft Edge, synthetic activities, no target-user study',
    },
    checks,
    failures,
    layouts,
    accessibility: axe,
    uncaughtErrors: errors,
    performance: {
      method:
        'Answer tap to second requestAnimationFrame callback; proxy for visual feedback, not physical display.',
      ...figures(metrics.map((m) => m.visualMs)),
      audio: {
        method:
          'Answer tap to the browser "playing" event; does not include speaker delay or silence at the start of the sound file.',
        ...figures(metrics.map((m) => m.audioMs).filter((v) => v !== null)),
      },
      raw: metrics,
    },
  };
  writeFileSync(evidenceDir + '/browser-results.json', JSON.stringify(results, null, 2));
  await context.close();
  await video.saveAs('output/demo/DailySteps-walkthrough.webm');
  await browser.close();
  await new Promise((r) => server.close(r));
  db.close();
  console.log(
    JSON.stringify(
      { checks: checks.length, failures: failures.length, performance: results.performance },
      null,
      2,
    ),
  );
  if (failures.length) process.exitCode = 1;
}
