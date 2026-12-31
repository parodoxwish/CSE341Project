import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createApp } from '../server/app.mjs';

const { app, db } = createApp({ databasePath: ':memory:' });
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
try {
  for (const [width, height] of [
    [375, 667],
    [768, 1024],
    [1440, 900],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(10000);
    const button = (name) => page.getByRole('button', { name }).first();
    await page.goto('http://127.0.0.1:' + server.address().port);
    await button('Open teacher workspace').click();
    await page.getByLabel('Password', { exact: true }).fill('DailySteps2026!');
    await button('Sign in').click();
    await button('Prepare this device').click();
    await button('Start learning').click();
    await page.locator('.learner-activities').waitFor();
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    if (width === 375) {
      const last = await page.locator('.learner-activities button').last().boundingBox();
      assert.ok(last.y + last.height <= height);
    }
    await button(/^Wash my hands/).click();
    await page.locator('.question-heading h1:focus').waitFor();
    await button('Book').click();
    await page.locator('.hint-button:enabled').waitFor();
    assert.equal(await page.locator('h1:focus').count(), 0);
    const hint = button('Show a hint');
    const position = () => page.evaluate(() => window.scrollY);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const before = await position();
    await hint.click();
    const text = page.getByText('Look for the soap.', { exact: true });
    await text.waitFor();
    const after = await position();
    assert.equal(after, before);
    assert.ok(await hint.evaluate((el) => el === document.activeElement));
    const box = await text.boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= height);
    console.log(width, { before, after, hintBottom: box.y + box.height });
    if (width === 375) {
      assert.ok(before > 0);
      await page.screenshot({ path: 'test-results/m3-mobile.png' });
      // Place the button near the bottom with the hint below the viewport.
      await hint.evaluate((el) => el.scrollIntoView({ block: 'end' }));
      assert.ok((await text.boundingBox()).y >= height);
      await hint.press('Enter');
      await page.waitForFunction(
        () => document.querySelector('.feedback p').getBoundingClientRect().bottom <= innerHeight,
      );
      assert.ok((await position()) > 0);
    }
    await button('Soap').click();
    await page.locator('.exercise-bottom .button:enabled').waitFor();
    assert.equal(await page.locator('h1:focus').count(), 0);
    await button('Continue').click();
    await page.locator('.question-heading h1:focus').waitFor();
    assert.equal(await text.count(), 0);
    await page.close();
    console.log('PASS M3', width);
  }
} finally {
  await browser.close();
  server.close();
  db.close();
}
