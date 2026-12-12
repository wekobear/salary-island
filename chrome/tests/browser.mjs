// Run the uploaded code in a disposable Chrome for Testing profile. The only
// fixtures are generated during this test. The user's Chrome profile is never opened.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const extension = process.env.EXTENSION_DIR || fileURLToPath(new URL('../extension/', import.meta.url));
const screenshots = fileURLToPath(new URL('../../work/chrome-shots/', import.meta.url));
await mkdir(screenshots, { recursive: true });
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium', executablePath: process.env.CHROME_BIN || undefined,
  args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension, '--no-first-run'],
  viewport: { width: 1280, height: 800 }, timezoneId: 'Asia/Shanghai', locale: 'zh-CN',
  headless: true, timeout: 90000,
});
const problems = [];
context.on('page', p => {
  p.on('pageerror', e => problems.push(e.message));
  p.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
});
context.on('request', request => {
  if (/^https?:/.test(request.url())) problems.push('Unexpected external request');
});
context.setDefaultTimeout(12000);
async function until(condition, message) {
  for (let index = 0; index < 80; index++) {
    if (await condition()) return;
    await delay(80);
  }
  assert.fail(message);
}

try {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  const base = 'chrome-extension://' + new URL(worker.url()).host + '/';
  console.log('Chrome', context.browser().version());
  const rawStored = () => worker.evaluate(async () => (await chrome.storage.local.get('salaryIsland')).salaryIsland);
  const badge = () => worker.evaluate(() => chrome.action.getBadgeText({}));
  const contexts = () => worker.evaluate(async () => (await chrome.runtime.getContexts({})).map(c => c.contextType));
  const visit = async path => {
    const p = await context.newPage();
    await p.clock.setFixedTime(new Date('2026-01-05T14:17:00+08:00'));
    await p.goto(base + path);
    return p;
  };
  const capture = async (p, name) => {
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: resolve(screenshots, name + '.png'), animations: 'disabled' });
  };
  const options = await visit('options.html');
  const stored = () => options.evaluate(async () => (await import('./store.js')).readState());
  const assertEncrypted = async () => {
    const raw = await rawStored();
    assert.deepEqual(Object.keys(raw).sort(), ['ciphertext', 'iv', 'schema']);
    assert.equal(raw.schema, 2);
    assert.equal(Buffer.from(raw.iv, 'base64').length, 12);
    assert.ok(Buffer.from(raw.ciphertext, 'base64').length > 16);
    assert.doesNotMatch(JSON.stringify(raw), /monthlyCents|周末去海边看日落/);
  };
  await options.locator('#salary').waitFor();
  await worker.evaluate(() => chrome.action.openPopup());
  await until(async () => (await contexts()).includes('POPUP'), 'Chrome action popup failed to open');
  const popup = await options.evaluate(() => {
    const w = chrome.extension.getViews({ type: 'popup' })[0];
    return w ? { width: w.innerWidth, body: w.document.body?.className } : null;
  });
  assert.equal(popup?.body, 'popup');
  console.log('Native popup context found', popup);
  await until(() => options.evaluate(() => {
    const w = chrome.extension.getViews({ type: 'popup' })[0];
    return w && w.document.getElementById('panel')?.hidden === false;
  }), 'Side panel control not ready');
  // Chrome exposes the toolbar popup as a separate target, outside
  // context.pages(). Send the click to the popup in this disposable test
  // profile. Calling element.click() across windows lacks a user gesture.
  const point = await options.evaluate(() => {
    const win = chrome.extension.getViews({ type: 'popup' })[0];
    const rect = win.document.getElementById('panel').getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  });
  const protocol = await context.browser().newBrowserCDPSession();
  const targets = (await protocol.send('Target.getTargets')).targetInfos;
  const { targetId } = targets.find(t => t.url === base + 'popup.html');
  const { sessionId } = await protocol.send('Target.attachToTarget', { targetId });
  for (const [id, type] of ['mousePressed', 'mouseReleased'].entries()) {
    const params = { ...point, type, button: 'left', clickCount: 1 };
    await protocol.send('Target.sendMessageToTarget', {
      sessionId, message: JSON.stringify({ id: id + 1, method: 'Input.dispatchMouseEvent', params })
    });
  }
  await until(async () => (await contexts()).includes('SIDE_PANEL'), 'Chrome side panel did not open');
  console.log('Side panel opened through actual toolbar popup');
  await protocol.detach();
  if (await worker.evaluate(() => !!chrome.sidePanel.close)) {
    await worker.evaluate(async () => chrome.sidePanel.close({ windowId: (await chrome.windows.getLastFocused()).id }));
  }
  const view = await visit('popup.html');
  await view.locator('#welcome').waitFor();
  await view.locator('#demo').click();
  await view.locator('#mode').waitFor();
  assert.equal(await rawStored(), undefined);
  assert.equal(await view.locator('#amount').innerText(), '¥19.99');
  await view.clock.setFixedTime(new Date('2026-01-05T14:17:06+08:00'));
  await view.locator('#list .done').waitFor();
  await view.locator('#endDemo').click();
  await view.locator('#welcome').waitFor();
  assert.equal(await rawStored(), undefined);
  console.log('Demo reaches threshold without storing a plan');
  await options.bringToFront();
  await options.locator('#salary').fill('0.00');
  await options.locator('#preview').click();
  await options.locator('#status.error').waitFor();
  assert.equal(await rawStored(), undefined);
  await options.locator('#salary').fill('17600.00');
  await options.locator('#preview').click();
  await options.locator('#estimate').waitFor();
  assert.match(await options.locator('#hourly').innerText(), /100\.00/);
  await options.locator('#savePlan').click();
  await options.locator('#status a').waitFor();
  await options.evaluate(() => scrollTo(0,0));
  await capture(options, '02-plan');
  assert.equal((await stored()).history[0].monthlyCents, 1760000);
  await options.locator('nav a[href="#goals"]').click();
  for (let i = 0; i < 2; i++) {
    const row = options.locator('#goalRows .goal').nth(i);
    await row.locator('.name').fill(['周末去海边看日落','一双轻便的跑鞋'][i]);
    await row.locator('.amount').fill(['520','880'][i]);
    await row.locator('.mode').selectOption(['daily','cumulative'][i]);
  }
  await options.locator('#goalRows .name').nth(2).fill('喜欢的乐队巡演');
  await options.locator('#saveGoals').click();
  await until(async () => (await stored()).goals[0].cents === 52000, 'Goal save failed');
  await options.locator('main:not([inert])').waitFor();
  await capture(options, '03-goals');
  const legacy = await stored();
  await assertEncrypted();
  await view.bringToFront();
  await view.reload();
  await view.locator('#dashboard').waitFor();
  assert.equal(await view.locator('#clock').innerText(), '03:42:54');
  assert.equal(await view.locator('#amount').innerText(), '¥428.50');
  await capture(view, '01-dashboard');
  await view.locator('#more').click();
  assert.equal(await view.locator('#list article').count(), 3);
  for (const width of [290, 320, 390, 450]) {
    await view.setViewportSize({ width, height: 700 });
    assert.ok(await view.evaluate(() => document.body.scrollWidth <= innerWidth), 'dashboard overflow ' + width);
  }
  await view.setViewportSize({ width:1280, height:800 });
  await view.locator('#eye').click();
  await until(async () => (await stored()).privacy && (await badge()) === '', 'Privacy badge not cleared');
  await until(async () => (await view.locator('#amount').innerText()) === '¥•••', 'Income visible during privacy');
  assert.doesNotMatch(await view.locator('body').innerText(), /428|海边|跑鞋|100\.00/);
  await capture(view, '04-privacy');
  await options.bringToFront();
  await options.locator('#locked').waitFor();
  await options.locator('#unhide').click();
  await options.locator('#goalRows').waitFor();
  await options.locator('nav a[href="#plan"]').click();
  await options.locator('#salary').fill('12345.67');
  await options.locator('#preview').click();
  await options.locator('#estimate').waitFor();
  const other = await visit('options.html#privacy');
  await other.locator('#badgeToggle').click();
  await until(async () => !(await stored()).badge, 'Badge toggle not persisted');
  await other.locator('#clear').click();
  await other.locator('#cancelClear').click();
  assert.equal((await stored()).history.length, 1);
  await other.locator('#clear').click();
  await other.locator('#confirmClear').click();
  await until(async () => (await stored()).history.length === 0, 'Reset failed');
  await options.bringToFront();
  await until(async () => await options.locator('#salary').inputValue() === '', 'Reset left an old draft');
  assert.equal(await options.locator('#daily').textContent(), '');
  await view.bringToFront();
  await view.locator('#welcome').waitFor();
  assert.equal(await worker.evaluate(async () => (await chrome.alarms.getAll()).length), 0);
  // Recreate a schema-1 installation from the synthetic plan and goals.
  // A fresh options document must decrypt the migrated record on its own.
  legacy.schema = 1;
  legacy.revision = (await stored()).revision + 1;
  await options.evaluate(value => chrome.storage.local.set({ salaryIsland: value }), legacy);
  assert.deepEqual(await stored(), legacy);
  await assertEncrypted();
  await options.reload();
  await until(async () => (await options.locator('#salary').inputValue()) === '17600.00',
    'Migrated plan missing after reload');
  assert.deepEqual(await stored(), legacy);
  await assertEncrypted();
  console.log('Encrypted local record and schema-1 migration survive reload');
  assert.deepEqual(problems, []);
  console.log('PASS real MV3 install, setup, calculation, storage, goals, privacy, stale drafts, reset, no web requests');
} finally {
  await context.close();
}
