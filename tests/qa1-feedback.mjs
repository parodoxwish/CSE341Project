import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createApp, activities } from '../server/app.mjs';

const { app, db } = createApp({ databasePath: ':memory:' });
// Include new activities even if they are not assigned to the demo learner by default.
for (const activity of activities)
  db.prepare('INSERT OR IGNORE INTO assignments VALUES (?,?,?)').run(
    'learner-ami',
    activity.id,
    activity.version,
  );
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 667 } });
  page.setDefaultTimeout(8000);
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click();
  await page.goto('http://127.0.0.1:' + server.address().port);
  await click('Open teacher workspace');
  await page.getByLabel('Password', { exact: true }).fill('DailySteps2026!');
  await click('Sign in');
  await click('Prepare this device');
  await click('Start learning');
  for (const activity of activities) {
    await page.getByRole('button', { name: new RegExp('^' + activity.title) }).click();
    for (const task of activity.tasks) {
      await page.getByRole('heading', { name: task.prompt, exact: true }).waitFor();
      const option = (id) => task.options.find((o) => o.id === id);
      const card = (id) => page.locator('.choice').filter({ hasText: option(id).label });
      const order = Array.isArray(task.answer);
      const ids = order ? task.answer : [task.answer];
      assert.equal(await page.locator('.answer-mark, .picture-hint').count(), 0);
      if (order) {
        for (const id of [ids[1], ids[0], ...ids.slice(2)]) await card(id).click();
        await click('Check order');
        await page.locator('.retry-feedback').waitFor();
        assert.equal(await page.locator('.answer-mark.retry').count(), 2);
        assert.equal(await page.locator('.answer-mark.right').count(), ids.length - 2);
      } else {
        const wrong = task.options.find((o) => o.id !== task.answer);
        await click(wrong.label);
        await card(wrong.id).locator('.answer-mark.retry').waitFor();
      }
      await click('Show a hint');
      await page.getByText(task.hint, { exact: true }).waitFor();
      assert.deepEqual(
        await page
          .locator('.hint-pictures img')
          .evaluateAll((images) => images.map((img) => img.getAttribute('src'))),
        ids.map((id) => '/pictures/' + option(id).icon + '.svg'),
      );
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (task.id === 'wash-order') {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: 'test-results/h4-order.png', fullPage: true });
      }
      if (order) {
        await click('Start again');
        assert.equal(await page.locator('.answer-mark').count(), 0);
        for (const id of ids) await card(id).click();
        await click('Check order');
      } else await click(option(task.answer).label);
      await page.locator('.correct-feedback').waitFor();
      assert.equal(await page.locator('.answer-mark.right').count(), ids.length);
      assert.equal(await page.locator('.answer-mark.retry, .picture-hint').count(), 0);
      await click(task === activity.tasks.at(-1) ? 'Finish activity' : 'Continue');
      console.log('PASS', task.id);
    }
    await click('Back to my activities');
  }
} finally {
  await browser.close();
  server.close();
  db.close();
}
