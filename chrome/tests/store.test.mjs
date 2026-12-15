import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { KEY, defaultPlan, clearState, readState, saveState } from '../extension/store.js';
import { snapshot } from '../extension/engine.js';

function event() {
  const listeners = new Set();
  return {
    addListener: fn => listeners.add(fn),
    emit: (...args) => listeners.forEach(fn => fn(...args)),
  };
}

// Model structured cloning across popup, settings, and service worker contexts.
// Concurrent callers queue only if they actually request the same named lock.
function browser(t) {
  const queues = new Map();
  const locks = {
    request(name, callback) {
      const result = (queues.get(name) ?? Promise.resolve()).then(callback);
      queues.set(name, result.catch(() => {}));
      return result;
    },
  };
  const session = { alarms: new Map(), badges: [], writes: 0 };
  const onChanged = event();
  const local = {
    async get(key) {
      assert.equal(key, KEY);
      return { [key]: structuredClone(session.data) };
    },
    async set(record) {
      assert.deepEqual(Object.keys(record), [KEY]);
      if (session.full) throw new Error('Storage full');
      const oldValue = session.data;
      session.data = structuredClone(record[KEY]);
      session.writes++;
      onChanged.emit(structuredClone({ [KEY]: { oldValue, newValue: session.data } }), 'local');
    },
    async setAccessLevel({ accessLevel }) { session.access = accessLevel; },
  };
  const chrome = {
    storage: { local, onChanged },
    runtime: { onMessage: event(), onInstalled: event(), onStartup: event() },
    action: {
      async setBadgeBackgroundColor() {},
      async setBadgeText({ text }) { session.badges.push(text); },
    },
    alarms: {
      onAlarm: event(),
      async get(name) { return session.alarms.get(name); },
      async create(name, options) { session.alarms.set(name, options); },
      async clear(name) { return session.alarms.delete(name); },
    },
  };
  for (const [key, value] of Object.entries({ chrome, navigator: { locks } })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
  }
  return session;
}

function plan(changes = {}) {
  return { ...defaultPlan(), zone: 'Asia/Shanghai', from: '2026-01-01', monthlyCents: 1_760_000, ...changes };
}

async function configure() {
  return saveState({ ...await readState(), history: [plan()] });
}

function legacy() {
  return {
    schema: 1, revision: 42, privacy: true, badge: false,
    history: [
      plan({ exceptions: { '2026-01-17': true } }),
      plan({ from: '2026-02-01', monthlyCents: 987_654_321, paidBreak: true }),
    ],
    goals: [{ id: 'synthetic-only', name: '虚构的海边旅行', cents: 350_000, mode: 'cumulative', from: '2026-01-07' }],
  };
}

function assertEncrypted(record) {
  assert.deepEqual(Object.keys(record).sort(), ['ciphertext', 'iv', 'schema']);
  assert.equal(record.schema, 2);
  for (const field of ['iv', 'ciphertext']) {
    assert.equal(typeof record[field], 'string');
    const bytes = Buffer.from(record[field], 'base64');
    assert.equal(bytes.toString('base64'), record[field]);
    if (field === 'iv') assert.equal(bytes.length, 12);
    else assert.ok(bytes.length > 16);
  }
  const payload = Buffer.from(record.ciphertext, 'base64').toString('utf8');
  for (const text of [JSON.stringify(record), payload]) {
    assert.doesNotMatch(text, /monthlyCents|987654321|虚构的海边旅行|synthetic-only|Asia\/Shanghai/);
  }
}

test('concurrent first reads migrate v1 once without changing revision, history or preferences', async t => {
  const session = browser(t);
  session.data = legacy();
  const responses = await Promise.all(Array.from({ length: 8 }, () => readState()));
  for (const value of responses) assert.deepEqual(value, legacy());
  assertEncrypted(session.data);
  const encrypted = structuredClone(session.data);
  const reopened = await import('../extension/store.js?another-page');
  assert.deepEqual(await reopened.readState(), legacy());
  assert.deepEqual(session.data, encrypted);
  assert.equal(session.writes, 1);
});

test('interrupted migration preserves the original record and can retry', async t => {
  const session = browser(t);
  session.data = legacy();
  session.full = true;
  await assert.rejects(readState());
  assert.deepEqual(session.data, legacy());
  assert.equal(session.writes, 0);
  session.full = false;
  assert.deepEqual(await readState(), legacy());
  assertEncrypted(session.data);
  assert.equal(session.writes, 1);
});

test('every migration, repeated save and reset uses a fresh IV and no cleartext fields', async t => {
  const session = browser(t);
  session.data = legacy();
  const ivs = new Set();
  function checkWrite() {
    assertEncrypted(session.data);
    assert.ok(!ivs.has(session.data.iv), 'reused AES-GCM IV');
    ivs.add(session.data.iv);
  }
  let current = await readState();
  checkWrite();
  for (let i = 0; i < 32; i++) {
    const next = { ...current, privacy: Boolean(i & 1), badge: Boolean(i & 2) };
    current = await saveState(next);
    checkWrite();
    assert.deepEqual(await readState(), { ...next, revision: next.revision + 1 });
  }
  await clearState(current.revision);
  checkWrite();
  assert.equal(ivs.size, session.writes);
  assert.deepEqual((await readState()).history, []);
});

test('invalid IV, damaged ciphertext and authentication tag fail closed with no overwrite', async t => {
  const session = browser(t);
  const saved = await configure();
  const original = structuredClone(session.data);
  assertEncrypted(original);
  const length = Buffer.from(original.ciphertext, 'base64').length;
  const damaged = [{ ...original, iv: '' }, { ...original, ciphertext: 'invalid!' }];
  for (const [field, offsets] of [['iv', [0, 11]], ['ciphertext', [0, Math.floor(length / 2), length - 1]]]) {
    for (const offset of offsets) {
      const bytes = Buffer.from(original[field], 'base64');
      bytes[offset] ^= 1;
      damaged.push({ ...original, [field]: bytes.toString('base64') });
    }
  }
  for (const record of damaged) {
    session.data = structuredClone(record);
    await assert.rejects(readState());
    await assert.rejects(saveState(saved));
    await assert.rejects(clearState(saved.revision));
    assert.deepEqual(session.data, record);
    assert.equal(session.writes, 1);
  }
  session.data = original;
  assert.deepEqual(await readState(), saved);
});

test('all six orders of plan, privacy and clear writers serialize at one revision', async t => {
  const session = browser(t);
  for (const order of ['pvc', 'pcv', 'vpc', 'vcp', 'cpv', 'cvp']) {
    session.data = undefined;
    session.writes = 0;
    const current = await configure();
    const writers = {
      p: () => saveState({ ...current, history: [plan({ monthlyCents: 880_000 })] }),
      v: () => saveState({ ...current, privacy: true }),
      c: () => clearState(current.revision),
    };
    const results = await Promise.allSettled([...order].map(key => writers[key]()));
    assert.deepEqual(results.map(r => r.status), ['fulfilled', 'rejected', 'rejected'], order);
    const winner = await readState();
    assert.equal(session.writes, 2);
    assert.equal(winner.revision, current.revision + 1);
    assert.equal(winner.privacy, order[0] === 'v');
    assert.equal(winner.history[0]?.monthlyCents, { p: 880_000, v: 1_760_000, c: undefined }[order[0]]);
  }
});

test('clear removes custom data and stale documents cannot restore it or erase a later plan', async t => {
  browser(t);
  const initial = await readState();
  const saved = await configure();
  const draft = await saveState({ ...saved, privacy: true, goals: [{ ...saved.goals[0], name: 'synthetic' }] });
  await clearState(draft.revision);
  const blank = await readState();
  assert.deepEqual(blank, { ...initial, revision: draft.revision + 1 });
  for (const old of [initial, saved, draft]) {
    await assert.rejects(saveState(old));
    await assert.rejects(clearState(old.revision));
  }
  assert.deepEqual(await readState(), blank);
  const fresh = await configure();
  await assert.rejects(saveState(draft));
  await assert.rejects(clearState(blank.revision));
  assert.deepEqual(await readState(), fresh);
});

test('damaged or unknown stored state is never silently replaced by defaults, saving or clearing', async t => {
  const session = browser(t);
  const good = await configure();
  const goal = good.goals[0];
  for (const invalid of [
    null, { schema: 2 }, { schema: 999 }, { revision: -1 }, { revision: 0.5 }, { privacy: 'false' }, { badge: 1 },
    { history: [plan({ monthlyCents: 0 })] }, { history: [plan(), plan()] },
    { history: [plan(), plan({ from: '2026-02-01', zone: 'UTC' })] },
    { history: [plan(), plan({ from: '2025-11-02' })] },
    { goals: [goal, goal] }, { goals: [{ ...goal, from: '2026-02-30' }] },
    { goals: [{ ...goal, cents: 1.1 }] }, { goals: [{ ...goal, mode: 'other' }] },
    { goals: Array.from({ length: 6 }, (_, i) => ({ ...goal, id: String(i) })) },
  ]) {
    const bad = invalid === null ? null : { ...good, ...invalid };
    session.data = structuredClone(bad);
    await assert.rejects(readState());
    await assert.rejects(saveState(good));
    await assert.rejects(clearState(good.revision));
    assert.deepEqual(session.data, bad);
  }
  assert.equal(session.writes, 1);
});

test('failed writes release the lock, keep the revision and never mutate drafts', async t => {
  const session = browser(t);
  const good = await configure();
  session.full = true;
  await assert.rejects(clearState(good.revision), /Storage full/);
  await assert.rejects(saveState({ ...good, privacy: true }), /Storage full/);
  assert.deepEqual(await readState(), good);
  session.full = false;
  await assert.rejects(saveState({ ...good, goals: [{ ...good.goals[0], cents: -1 }] }));
  const draft = { ...good, privacy: true };
  const pending = saveState(draft);
  draft.history[0].monthlyCents = 123;
  const result = await pending;
  assert.equal(draft.revision, good.revision);
  assert.equal(result.history[0].monthlyCents, 1_760_000);
  assert.deepEqual(await readState(), result);
});

test('later plans preserve earlier earnings and goal start dates across new reads', async t => {
  browser(t);
  const original = await configure();
  const when = Date.parse('2026-01-05T10:00:00+08:00');
  const before = snapshot(original.history, when);
  const later = plan({ from: '2026-01-06', monthlyCents: 880_000 });
  await saveState({ ...original, history: [...original.history, later] });
  const next = await readState();
  assert.deepEqual(snapshot(next.history, when), before);
  assert.equal(snapshot(next.history, when + 86_400_000).earnedCents, 5000);
  assert.ok(next.goals.every(goal => goal.from === original.history[0].from));
  await saveState({ ...next, privacy: true });
  assert.deepEqual((await readState()).history, next.history);
});

test('worker propagates privacy and plan changes, clears stale badges and cancels alarms', async t => {
  const session = browser(t);
  t.mock.method(Date, 'now', () => Date.parse('2026-01-05T11:00:00+08:00'));
  await import('../extension/worker.js');
  let updates = 0;
  async function expectBadge(text, enabled) {
    // Decryption and IndexedDB can take multiple event-loop turns. Even two
    // consecutive blank badges must come from distinct completed refreshes.
    updates++;
    const deadline = performance.now() + 3000;
    while (session.badges.length < updates || session.alarms.size !== Number(enabled)) {
      if (performance.now() >= deadline) assert.fail('worker did not complete refresh ' + updates);
      await delay(2);
    }
    assert.equal(session.badges.length, updates);
    assert.equal(session.badges.at(-1), text);
    assert.equal(session.alarms.size, Number(enabled));
    if (enabled) assert.equal([...session.alarms.values()][0].periodInMinutes, 1);
  }
  await expectBadge('', false);
  assert.equal(session.access, 'TRUSTED_CONTEXTS');
  const first = await configure();
  await expectBadge('25%', true);
  const next = await saveState({ ...first, history: [plan({ hasBreak: false, end: '13:00' })] });
  await expectBadge('50%', true);
  const hidden = await saveState({ ...next, privacy: true });
  await expectBadge('', false);
  const off = await saveState({ ...hidden, privacy: false, badge: false });
  await expectBadge('', false);
  const shown = await saveState({ ...off, badge: true });
  await expectBadge('50%', true);
  const encrypted = structuredClone(session.data);
  session.data = { ...encrypted, ciphertext: '' };
  chrome.runtime.onStartup.emit();
  await expectBadge('', false);
  session.data = encrypted;
  chrome.runtime.onStartup.emit();
  await expectBadge('50%', true);
  await clearState(shown.revision);
  await expectBadge('', false);
  assert.ok(session.badges.every(text => /^(?:\d{1,3}%)?$/.test(text)));
});

test('MV3 package has only local capabilities and blocks external connections', async () => {
  const dir = new URL('../extension/', import.meta.url);
  const read = file => readFile(new URL(file, dir), 'utf8');
  const manifest = JSON.parse(await read('manifest.json'));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual([...manifest.permissions].sort(), ['alarms', 'sidePanel', 'storage']);
  for (const field of ['host_permissions', 'optional_permissions', 'optional_host_permissions',
    'content_scripts', 'externally_connectable', 'web_accessible_resources']) {
    assert.equal(manifest[field], undefined, field);
  }
  const csp = manifest.content_security_policy.extension_pages;
  for (const rule of ["default-src 'self'", "script-src 'self'", "connect-src 'none'", "form-action 'none'"]) {
    assert.ok(csp.split(';').map(s => s.trim()).includes(rule), rule);
  }
  for (const file of await readdir(dir, { recursive: true })) {
    if (!/\.(js|html|css)$/.test(file)) continue;
    const source = await read(file);
    assert.doesNotMatch(source, /\b(?:fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|chrome\.storage\.sync)/, file);
    assert.doesNotMatch(source, /(?:src\s*=\s*["']|url\(\s*["']?)https?:/i, file);
  }
});

test('view and independent preferences survive reopening and preserve old denominations', async t => {
  const session = browser(t);
  session.data = legacy();
  const old = await readState();
  const saved = await saveState({ ...old, view: 'clock', language: 'ja', currency: 'USD', payday: 31 });
  assert.deepEqual(await readState(), saved);
  assert.deepEqual(saved.history, old.history);
  assert.deepEqual(saved.goals, old.goals);
  assertEncrypted(session.data);
  const edited = await saveState({ ...saved, language: 'ko' });
  assert.equal(edited.currency, 'USD');
  assert.equal(edited.view, 'clock');
  for (const change of [{ payday: 32 }, { language: 'de' }, { currency: 'abc' }, { view: 'other' }]) {
    await assert.rejects(saveState({ ...edited, ...change }));
    assert.deepEqual(await readState(), edited);
  }
});
