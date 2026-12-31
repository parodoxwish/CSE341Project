import {
  mkdirSync,
  cpSync,
  copyFileSync,
  readFileSync,
  writeFileSync,
  existsSync,
  lstatSync,
  unlinkSync,
  symlinkSync,
} from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const root = resolve('.'),
  destination = resolve('tmp/extension-proof');
mkdirSync(destination, { recursive: true });
for (const dir of ['src', 'public', 'shared', 'server', 'scripts'])
  cpSync(resolve(dir), resolve(destination, dir), { recursive: true });
for (const file of ['package.json', 'tsconfig.json', 'vite.config.ts', 'index.html'])
  copyFileSync(file, resolve(destination, file));
const nmLink = resolve(destination, 'node_modules');
try {
  if (lstatSync(nmLink).isSymbolicLink()) unlinkSync(nmLink);
} catch {
  // link does not exist yet
}
if (!existsSync(nmLink)) symlinkSync(resolve('node_modules'), nmLink, 'junction');
const hash = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const before = hash('src/App.tsx');
// yes-no 已正式接入主仓库；在隔离副本中追加第 5 个题型 quick-check 验证扩展性
const module = readFileSync('examples/yes-no.tsx', 'utf8')
  .replace("'../src/types'", "'../../types'")
  .replaceAll('YesNo', 'QuickCheck')
  .replace("'yes-no'", "'quick-check'");
writeFileSync(resolve(destination, 'src/exercises/types/quick-check.tsx'), module);
const catalogue = JSON.parse(readFileSync('shared/activities.json', 'utf8'));
catalogue.push({
  id: 'tidy-up',
  version: 1,
  title: 'Put things away',
  description: 'Try a new quick check exercise.',
  category: 'Getting ready',
  icon: 'book',
  color: 'sage',
  duration: '1 min',
  tasks: [
    {
      id: 'tidy-book',
      type: 'quick-check',
      prompt: 'Does a book belong in a school bag?',
      audio: 'bag-object',
      hint: 'A book goes in your school bag.',
      options: [
        { id: 'yes', label: 'Yes', icon: 'yes' },
        { id: 'no', label: 'No', icon: 'no' },
      ],
      answer: 'yes',
    },
  ],
});
writeFileSync(resolve(destination, 'shared/activities.json'), JSON.stringify(catalogue, null, 2));
for (const args of [
  [resolve('node_modules/typescript/bin/tsc'), '--noEmit'],
  [resolve('node_modules/vite/bin/vite.js'), 'build'],
  ['scripts/build-cache.mjs'],
]) {
  const r = spawnSync(process.execPath, args, { cwd: destination, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stdout + '\n' + r.stderr);
}
const { createApp } = await import(pathToFileURL(resolve(destination, 'server/app.mjs')).href);
const { app, db } = createApp({
  databasePath: ':memory:',
  staticPath: resolve(destination, 'dist'),
});
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ channel: 'msedge', headless: true }),
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const checks = [];
try {
  const login = await fetch(base + '/api/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'teacher', password: 'DailySteps2026!' }),
  });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  await fetch(base + '/api/students/learner-ami/assignments', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ activityIds: ['tidy-up'] }),
  });
  await page.goto(base);
  await page.getByRole('button', { name: 'Open teacher workspace' }).click();
  await page.getByLabel('Password', { exact: true }).fill('DailySteps2026!');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: 'Prepare this device', exact: true }).click();
  await page.getByRole('button', { name: 'Start learning', exact: true }).click();
  await page.getByRole('button', { name: /Put things away/ }).click();
  await page.getByRole('button', { name: 'No', exact: true }).click();
  await page.getByText('Let’s try once more. You can use a hint.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.getByRole('button', { name: 'Finish activity', exact: true }).click();
  await page.getByRole('heading', { name: 'You did it, Ami.', exact: true }).waitFor();
  await page.waitForTimeout(300);
  const record = db.prepare('SELECT * FROM attempts').get();
  assert.ok(record);
  assert.equal(record.activity_id, 'tidy-up');
  assert.equal(record.first_correct, 0);
  assert.equal(record.retries, 1);
  assert.equal(hash('src/App.tsx'), before);
  assert.equal(hash(resolve(destination, 'src/App.tsx')), before);
  checks.push(
    'Added a sixth activity and a fifth exercise renderer (quick-check) in an isolated copy.',
    'Existing learner engine file is byte-for-byte unchanged.',
    'New renderer showed incorrect and correct feedback through the existing engine.',
    'Existing server validation graded the choice-compatible new task and stored one record.',
  );
  await page.screenshot({ path: 'test-results/extension-completion.png', fullPage: true });
  writeFileSync(
    'test-results/extension-results.json',
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        status: 'passed',
        engineSha256: before,
        changedFiles: ['shared/activities.json', 'src/exercises/types/quick-check.tsx'],
        checks,
        limitations:
          'New renderer uses the existing string-answer grading contract; arbitrary new scoring models are outside this proof.',
      },
      null,
      2,
    ),
  );
  console.log('PASS ' + checks.join('\nPASS '));
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  db.close();
}
