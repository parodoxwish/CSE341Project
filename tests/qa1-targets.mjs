import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createApp } from '../server/app.mjs';

const { app, db } = createApp({ databasePath: ':memory:' });
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
const page = await browser.newPage();
page.setDefaultTimeout(8000);
const click = (name) => page.getByRole('button', { name, exact: true }).first().click();
const failures = [];
async function checkTargets(screen) {
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const targets = await page
      .locator(
        'button:visible, .brand, .checkbox-label:visible, select:visible, input:visible:not([type=checkbox])',
      )
      .evaluateAll((nodes) =>
        nodes.map((node) => {
          const { width, height } = node.getBoundingClientRect();
          return {
            name: node.innerText.trim() || node.id,
            width,
            height,
            min: node.matches('.choice') ? 112 : 48,
          };
        }),
      );
    for (const t of targets) {
      if (Math.min(t.width, t.height) < t.min) failures.push({ screen, viewport: width, ...t });
    }
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      screen + ' overflow at ' + width,
    );
    console.log(
      screen,
      width,
      targets.length,
      'targets, minimum height',
      Math.min(...targets.map((t) => t.height)),
    );
  }
}
try {
  await page.goto('http://127.0.0.1:' + server.address().port);
  await click('Open teacher workspace');
  await page.getByLabel('Password', { exact: true }).fill('DailySteps2026!');
  await click('Sign in');
  await click('Learners');
  const ami = page.getByRole('button', { name: 'Ami', exact: true });
  await ami.waitFor();
  assert.equal(await page.locator('.learner-row fieldset:visible').count(), 0);
  await checkTargets('Collapsed learners');
  await ami.press('Enter');
  const label = page.locator('.learner-row .checkbox-label').first();
  await label.waitFor();
  await page.locator('.brand').waitFor();
  await page.locator('.button.compact').waitFor();
  await checkTargets('Learners');
  const box = label.getByRole('checkbox');
  const initial = await box.isChecked();
  await label.click({ position: { x: 5, y: 2 } });
  assert.equal(await box.isChecked(), !initial);
  await ami.press('Space');
  assert.equal(await ami.getAttribute('aria-expanded'), 'false');
  assert.match(await ami.innerText(), /Unsaved/);
  await click('Ben');
  await ami.click();
  assert.equal(await page.locator('.learner-row fieldset:visible').count(), 2);
  assert.equal(await box.isChecked(), !initial);
  await click('Rename Ami');
  await page.getByLabel('New name for Ami').press('Escape');
  assert.equal(await ami.getAttribute('aria-expanded'), 'true');
  await label.click({ position: { x: 40, y: 24 } });
  assert.equal(await box.isChecked(), initial);
  await click('Overview');
  await click('Prepare this device');
  await click('Start learning');
  await page.getByRole('button', { name: /^Wash my hands/ }).click();
  await click('Soap');
  await page.getByRole('button', { name: 'Continue', exact: true }).waitFor();
  await checkTargets('Picture choice');
  await click('Continue');
  await click('Add soap');
  await click('Continue');
  await page.locator('.sequence-actions').waitFor();
  await checkTargets('Sequence');
  assert.deepEqual(failures, []);
  console.log('PASS L11');
} finally {
  await browser.close();
  server.close();
  db.close();
}
