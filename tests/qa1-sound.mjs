import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createApp } from '../server/app.mjs';

const { app, db } = createApp({ databasePath: ':memory:' });
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 667 } });
  page.setDefaultTimeout(10000);
  const button = (name) => page.getByRole('button', { name, exact: true }).first();
  const setting = page.getByRole('checkbox', { name: 'Play answer sounds on this device' });
  await page.addInitScript(() => {
    window.played = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      this.addEventListener('playing', () => window.played.push(this.src.split('/').pop()), {
        once: true,
      });
      return play.call(this);
    };
  });
  await page.goto('http://127.0.0.1:' + server.address().port);
  await button('Open teacher workspace').click();
  await page.getByLabel('Password', { exact: true }).fill('DailySteps2026!');
  await button('Sign in').click();
  await setting.waitFor();
  assert.equal(await setting.isChecked(), false);
  await setting.focus();
  await setting.press('Space');
  await button('Sound on').waitFor();
  assert.ok(await setting.isChecked());
  assert.ok((await page.locator('.prepare-copy .checkbox-label').boundingBox()).height >= 48);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button('Sound on').click();
  await button('Sound off').waitFor();
  assert.equal(await setting.isChecked(), false);
  await setting.click();
  await button('Sound on').waitFor();
  await button('Prepare this device').click();
  await button('Start learning').click();
  await page.reload();
  await button('Sound on').waitFor();
  console.log('PASS checkbox, keyboard, header sync, device persistence');
  await page.getByRole('button', { name: /^Wash my hands/ }).click();
  await button('Sound on').click();
  await button('Sound off').waitFor();
  await button('Listen').click();
  await page.waitForFunction(() => window.played.includes('wash-object.wav'));
  await button('Book').click();
  await page.locator('.hint-button:enabled').waitFor();
  assert.deepEqual(await page.evaluate(() => window.played), ['wash-object.wav']);
  await button('Sound off').click();
  await button('Sound on').waitFor();
  await button('Soap').click();
  await page.waitForFunction(() => window.played.includes('correct.wav'));
  console.log('PASS manual narration while muted, quiet retry and audible correct answer');
} finally {
  await browser.close();
  server.close();
  db.close();
}
