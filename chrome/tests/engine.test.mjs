import assert from 'node:assert/strict';
import test from 'node:test';
import { cumulative, dateKey, snapshot, validatePlan } from '../extension/engine.js';

function plan(overrides = {}) {
  return {
    from: '2026-01-01', monthlyCents: 1_760_000, days: [1, 2, 3, 4, 5],
    start: '09:00', end: '18:00', breakStart: '12:00', breakEnd: '13:00',
    hasBreak: true, paidBreak: false, exceptions: {}, zone: 'Asia/Shanghai',
    ...overrides,
  };
}

const at = (date, clock) => Date.parse(date + 'T' + clock + '+08:00');
const monday = clock => at('2026-01-05', clock);

test('native A01–A04: exact clock boundaries, unpaid lunch, daily cap and rest days', () => {
  const history = [plan()];
  const cases = [
    ['08:59:59.100', 'before', 1, 0, 0],
    ['09:00:00', 'working', 32400, 0, 0],
    ['10:00:00', 'working', 28800, 3600, 10000],
    ['12:00:00', 'break', 21600, 10800, 30000],
    ['12:59:59', 'break', 18001, 10800, 30000],
    ['13:00:00', 'working', 18000, 10800, 30000],
    ['13:30:00', 'working', 16200, 12600, 35000],
    ['18:00:00', 'after', 0, 28800, 80000],
    ['23:59:59', 'after', 0, 28800, 80000],
  ];
  for (const [time, state, remaining, elapsed, earnedCents] of cases) {
    assert.deepEqual(snapshot(history, monday(time)), {
      date: '2026-01-05', currency: 'CNY', state, remaining, elapsed, total: 28800,
      earnedCents, dayCents: 80000, hourlyYuan: 100, monthSeconds: 22 * 28800,
    });
  }
  const lunch = snapshot([plan({ paidBreak: true })], monday('12:30'));
  assert.equal(lunch.state, 'working');
  assert.equal(lunch.elapsed, 12600);
  assert.equal(snapshot(history, at('2026-01-04', '11:00')).state, 'rest');
  assert.equal(snapshot(history, at('2026-02-02', '11:00')).monthSeconds, 20 * 28800);
});

test('native Swift Calendar reference shifts on DST gap, fold and 30-minute offset change', () => {
  // SalaryEngine.snapshot, shift 01:00–04:00 every day, no break.
  for (const [zone, from, instant, total, monthSeconds, dayCents] of [
    ['America/New_York', '2026-03-08', '2026-03-08T16:00Z', 7200, 331200, 38260],
    ['America/New_York', '2026-11-01', '2026-11-01T17:00Z', 14400, 327600, 77362],
    ['Australia/Lord_Howe', '2026-10-04', '2026-10-04T05:00Z', 9000, 333000, 47567],
  ]) {
    const result = snapshot([plan({ zone, from, start: '01:00', end: '04:00', hasBreak: false,
      days: [0, 1, 2, 3, 4, 5, 6] })], Date.parse(instant));
    assert.deepEqual([result.date, result.total, result.monthSeconds, result.earnedCents],
      [from, total, monthSeconds, dayCents]);
  }
  const nonexistent = plan({ zone: 'America/New_York', start: '02:30', end: '04:00',
    hasBreak: false, days: [0] });
  assert.equal(snapshot([nonexistent], Date.parse('2026-03-08T07:00Z')).total, 3600);
  assert.equal(dateKey(Date.parse('2026-02-01T00:00Z'), 'America/New_York'), '2026-01-31');
  assert.equal(dateKey(Date.parse('2026-01-31T18:15Z'), 'Asia/Kathmandu'), '2026-02-01');
});

test('history selects each civil plan, uses the first schedule for the denominator and clips earlier earnings', () => {
  const history = [plan({ from: '2026-01-16', monthlyCents: 3_520_000, paidBreak: true }),
    plan({ from: '2026-01-05' })];
  const result = snapshot(history, at('2026-01-16', '19:00'));
  const denominator = (11 * 8 + 11 * 9) * 3600;
  assert.equal(result.monthSeconds, denominator);
  assert.equal(result.dayCents, Math.floor(3_520_000 * 9 * 3600 / denominator));
  const beforePlan = snapshot(history, at('2026-01-02', '18:00'));
  assert.deepEqual([beforePlan.earnedCents, beforePlan.hourlyYuan, beforePlan.monthSeconds], [0, 0, 22 * 8 * 3600]);
  assert.equal(cumulative(history, '2025-12-01', at('2026-01-16', '19:00')),
    9 * 80000 + result.dayCents);
  assert.equal(cumulative(history, '2026-01-17', at('2026-01-16', '19:00')), 0);
});

test('preview edits, corrections, same-day overrides, clock rollback and zero-work months', () => {
  const history = [plan()];
  const read = () => cumulative(history, '2026-01-05', at('2026-01-06', '10:00'));
  assert.equal(read(), 90000);
  history[0].monthlyCents *= 2;
  assert.equal(read(), 180000);
  history.push(plan({ from: '2026-01-06' }));
  assert.equal(read(), 170000);
  history.push(plan({ from: '2026-01-06', monthlyCents: 880_000 }));
  assert.equal(read(), 165000);
  assert.equal(cumulative(history, '2026-01-05', monday('10:00')), 20000);
  assert.equal(read(), 165000);
  history[2].exceptions['2026-01-06'] = false;
  assert.equal(snapshot(history, at('2026-01-06', '10:00')).state, 'rest');
  assert.equal(read(), 160000);
  const exceptions = Object.fromEntries(Array.from({ length: 31 }, (_, i) =>
    ['2026-01-' + String(i + 1).padStart(2, '0'), false]));
  const rest = snapshot([plan({ exceptions })], monday('10:00'));
  assert.deepEqual([rest.state, rest.total, rest.monthSeconds, rest.hourlyYuan, rest.dayCents],
    ['rest', 0, 0, 0, 0]);
});

test('invalid dates, schedules, mixed time zones and unsafe amounts fail validation', () => {
  for (const override of [
    { from: '2026-02-29' }, { days: [] }, { days: [7] }, { hasBreak: 'true' },
    { start: '24:00' }, { end: '09:00' }, { breakStart: '13:00' }, { breakEnd: '19:00' },
    { exceptions: { '2026-03-32': false } }, { exceptions: { '2026-01-01': 1 } },
    { zone: 'invalid/zone' }, { monthlyCents: 1.5 }, { monthlyCents: 0 }, { monthlyCents: 100_000_000_001 },
  ]) assert.throws(() => validatePlan(plan(override)), /[\u4e00-\u9fff]/);
  assert.throws(() => snapshot([plan(), plan({ zone: 'Asia/Tokyo' })]), /时区/);
  assert.throws(() => snapshot([]), /计划/);
  assert.throws(() => cumulative([plan()], '2026-02-30'), /日期/);
});

test('seeded histories preserve exact integer cents, daily bounds and cross-month additivity', () => {
  let seed = 20261212;
  const draw = max => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * max);
  };
  for (let trial = 0; trial < 128; trial++) {
    const history = [plan({ monthlyCents: 1 + draw(100_000_000_000), paidBreak: Boolean(draw(2)) }),
      plan({ from: '2026-01-21', monthlyCents: 1 + draw(100_000_000_000),
        exceptions: { '2026-01-24': Boolean(draw(2)) } })];
    const now = at('2026-02-05', '00:00') + draw(86_400_000);
    const s = snapshot(history, now);
    assert.ok(s.elapsed >= 0 && s.elapsed <= s.total);
    assert.equal(s.earnedCents, Number(BigInt(history[1].monthlyCents) * BigInt(s.elapsed) / BigInt(s.monthSeconds)));
    let total = s.earnedCents;
    for (let day = at('2026-01-01', '23:59:59'); day < at('2026-02-05', '00:00'); day += 86_400_000) {
      total += snapshot(history, day).earnedCents;
    }
    assert.equal(cumulative(history, '2026-01-01', now), total, 'seed 20261212 trial ' + trial);
    assert.equal(cumulative(structuredClone(history), '2026-01-01', now), total);
  }
});

test('each new plan preserves all settled days and projects only its own remaining month', () => {
  for (let change = 2; change <= 31; change++) {
    for (const paidBreak of [false, true]) {
      const date = '2026-01-' + String(change).padStart(2, '0');
      const day = at(date, '00:00');
      const history = [plan({ days: [0, 1, 2, 3, 4, 5, 6] })];
      if (change > 10) history.push(plan({ from: '2026-01-10', days: [0, 1, 2, 3, 4, 5, 6],
        hasBreak: false, end: '16:00', monthlyCents: 1_234_567 }));
      const previous = cumulative(history, '2026-01-01', day - 1);
      const yesterday = snapshot(history, day - 1);
      history.push(plan({ from: date, monthlyCents: 2_345_678, paidBreak, end: '20:00',
        days: [0, 1, 2, 3, 4, 5, 6], exceptions: { '2026-01-01': false } }));
      assert.deepEqual(snapshot(history, day - 1), yesterday);
      assert.equal(cumulative(history, '2026-01-01', day - 1), previous);
      assert.equal(cumulative(history, '2026-01-01', day), previous);
      const priorHours = Math.min(9, change - 1) * 8 + Math.max(0, change - 10) * 7;
      const hours = paidBreak ? 11 : 10;
      const projected = priorHours + (32 - change) * hours;
      const end = day + 86_400_000 - 1;
      assert.equal(snapshot(history, end).monthSeconds, projected * 3600);
      assert.equal(cumulative(history, '2026-01-01', end),
        previous + Math.floor(2_345_678 * hours / projected));
    }
  }
});

test('historical totals match independent daily sums in each original currency', () => {
  const history = [plan(), plan({ from: '2026-01-09', currency: 'JPY' }),
    plan({ from: '2026-02-03', currency: 'CNY' })];
  const totals = { CNY: 0, JPY: 0, USD: 0 };
  for (let day = 0; day < 48; day++) {
    const now = at('2026-01-01', '19:00:00') + day * 86400000;
    const today = snapshot(history, now);
    totals[today.currency] += today.earnedCents;
    for (const [currency, expected] of Object.entries(totals)) {
      assert.equal(cumulative(history, history[0].from, now, currency), expected);
    }
    assert.equal(cumulative(history, history[0].from, now), totals[today.currency]);
  }
});
