import test from 'node:test';
import assert from 'node:assert/strict';
import { nextVersion } from '../version.mjs';

test('Shanghai year boundaries reset both kinds exactly at local midnight, including skipped years', () => {
  for (let n = 0; n < 100; n++) {
    const midnight = Date.UTC(2026 + n, 11, 31, 16);
    for (const minor of [0, 1, 9, 10]) {
      for (const patch of [0, 1, 9, 10]) {
        const current = [n, minor, patch].join('.');
        assert.equal(nextVersion(current, 'patch', midnight - 1), [n, minor, patch + 1].join('.'));
        assert.equal(nextVersion(current, 'minor', midnight - 1), [n, minor + 1, 0].join('.'));
        for (const kind of ['patch', 'minor']) {
          assert.equal(nextVersion(current, kind, midnight), [n + 1, 0, 1].join('.'));
          assert.equal(nextVersion('0.9.8', kind, midnight), [n + 1, 0, 1].join('.'));
        }
      }
    }
    for (const kind of ['patch', 'minor']) {
      assert.throws(() => nextVersion([n + 1, 0, 1].join('.'), kind, midnight - 1), /回退/);
    }
  }
});

test('rejects unsupported operations, invalid versions, dates and Chrome component overflow', () => {
  const now = Date.parse('2026-01-01T00:00:00+08:00');
  assert.equal(nextVersion('0.0.1', 'patch', now), '0.0.2');
  assert.throws(() => nextVersion('0.0.1', 'major', now));
  assert.throws(() => nextVersion('0.0.1', 'patch', NaN));
  assert.throws(() => nextVersion('0.0.1', 'patch', now - 1), /回退/);
  for (const value of ['0.1', '0.1.2.3', '0.01.2', '0.1.-2', '0.1.2-beta', '0.65536.0', null]) {
    assert.throws(() => nextVersion(value, 'patch', now));
  }
  assert.throws(() => nextVersion('0.0.65535', 'patch', now), /65535/);
  assert.throws(() => nextVersion('0.65535.0', 'minor', now), /65535/);
  assert.equal(nextVersion('0.0.65535', 'minor', now), '0.1.0');
});
