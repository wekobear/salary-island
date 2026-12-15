import test from 'node:test';
import assert from 'node:assert/strict';
import { introduceSettings, rememberExistingInstall } from '../extension/onboarding.js';

test('first open is serialized and retries failed tab opening; existing records and upgrades bypass setup', async t => {
  let record = {};
  let pending = Promise.resolve();
  let opens = 0;
  let fail = true;
  t.mock.method(navigator.locks, 'request', (_name, fn) => {
    pending = pending.catch(() => {}).then(fn);
    return pending;
  });
  globalThis.chrome = {
    storage: { local: { get: async () => ({ ...record }), set: async value => Object.assign(record, value) } },
    runtime: { async openOptionsPage() { if (fail) throw Error('window unavailable'); opens++; } }
  };
  t.after(() => { delete globalThis.chrome; });
  await assert.rejects(introduceSettings());
  fail = false;
  const results = await Promise.all(Array.from({length: 8}, introduceSettings));
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(opens, 1);
  record = { salaryIsland: { schema: 2 } };
  assert.equal(await introduceSettings(), false);
  record = {};
  await rememberExistingInstall();
  assert.equal(await introduceSettings(), false);
  assert.equal(opens, 1);
});
