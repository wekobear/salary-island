// All dates in the schedule are civil dates in one IANA time zone. Only
// elapsed time and countdowns use absolute instants, including on DST days.
const DAY = 86_400_000;
const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const formatters = new Map();

function formatter(zone) {
  if (typeof zone !== 'string' || !zone || /^[+-]/.test(zone)) {
    throw new Error('请填写有效的工作时区。');
  }
  if (!formatters.has(zone)) {
    try {
      formatters.set(zone, new Intl.DateTimeFormat('en-CA', {
        timeZone: zone, calendar: 'gregory', hourCycle: 'h23',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
      }));
    } catch {
      throw new Error('工作时区无效，请使用 Asia/Shanghai 等标准时区。');
    }
  }
  return formatters.get(zone);
}

function localParts(ms, zone) {
  if (!Number.isFinite(ms) || Math.abs(ms) > 8.64e15) throw new Error('当前时间无效。');
  const parts = {};
  for (const { type, value } of formatter(zone).formatToParts(ms)) {
    if (type !== 'literal') parts[type] = value;
  }
  return parts;
}

export function dateKey(now, zone) {
  const { year, month, day } = localParts(now, zone);
  return [year.padStart(4, '0'), month, day].join('-');
}

function civilDay(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key) || key.startsWith('0000')) {
    throw new Error('请使用 YYYY-MM-DD 格式的日期。');
  }
  const day = Date.parse(key + 'T00:00:00Z');
  if (!Number.isFinite(day) || isoDay(day) !== key) throw new Error('计划日期无效。');
  return day;
}

function isoDay(day) {
  return new Date(day).toISOString().slice(0, 10);
}

function minutes(value) {
  if (typeof value !== 'string' || !clockTime.test(value)) throw new Error('请使用 HH:mm 格式的时间。');
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
}

export function validatePlan(plan) {
  if (!plan || typeof plan !== 'object') throw new Error('请先填写薪酬计划。');
  civilDay(plan.from);
  formatter(plan.zone);
  if (!Number.isSafeInteger(plan.monthlyCents) || plan.monthlyCents < 1 || plan.monthlyCents > 100_000_000_000) {
    throw new Error('月薪须大于零，且不超过 10 亿。');
  }
  if (!Array.isArray(plan.days) || !plan.days.length ||
      !plan.days.every(day => Number.isInteger(day) && day >= 0 && day <= 6)) {
    throw new Error('请至少选择一个有效工作日。');
  }
  const start = minutes(plan.start);
  const end = minutes(plan.end);
  if (start >= end) throw new Error('下班须晚于上班，暂不支持跨午夜班次。');
  if (typeof plan.hasBreak !== 'boolean' || typeof plan.paidBreak !== 'boolean') {
    throw new Error('午休设置无效。');
  }
  if (plan.hasBreak) {
    const left = minutes(plan.breakStart);
    const right = minutes(plan.breakEnd);
    if (left < start || right > end || left >= right || right - left >= end - start) {
      throw new Error('午休须在班次内，且短于整个班次。');
    }
  }
  if (!plan.exceptions || typeof plan.exceptions !== 'object' || Array.isArray(plan.exceptions)) {
    throw new Error('调休安排无效。');
  }
  for (const [key, workday] of Object.entries(plan.exceptions)) {
    civilDay(key);
    if (typeof workday !== 'boolean') throw new Error('调休日期必须标记为工作或休息。');
  }
}

// Use the same first-occurrence / next-valid-time policy as Calendar when a
// clock repeats or skips local minutes. The ordinary day needs two zone reads.
function offsetAt(ms, zone) {
  const p = localParts(ms, zone);
  const local = Date.parse(p.year.padStart(4, '0') + '-' + p.month + '-' + p.day +
    'T' + p.hour + ':' + p.minute + ':' + p.second + 'Z');
  return local - ms;
}

function boundaries(day, zone) {
  const earlier = offsetAt(day - DAY, zone);
  const later = offsetAt(day + 2 * DAY, zone);
  return time => {
    const wall = day + minutes(time) * 60_000;
    const first = wall - earlier;
    if (earlier === later || offsetAt(first, zone) === earlier) return first;
    const second = wall - later;
    if (offsetAt(second, zone) === later) return second;
    // A nonexistent wall time lies in a forward jump. Find its first valid second.
    let low = second;
    let high = first;
    while (high - low > 1000) {
      const mid = low + Math.floor((high - low) / 2000) * 1000;
      if (offsetAt(mid, zone) === earlier) low = mid;
      else high = mid;
    }
    return high;
  };
}

function shift(plan, day, key) {
  const works = plan.exceptions[key] ?? plan.days.includes(new Date(day).getUTCDay());
  if (!works) return { total: 0, intervals: [] };
  const at = boundaries(day, plan.zone);
  const start = at(plan.start);
  const end = at(plan.end);
  const intervals = plan.hasBreak && !plan.paidBreak
    ? [[start, at(plan.breakStart)], [at(plan.breakEnd), end]]
    : [[start, end]];
  const total = intervals.reduce((sum, [a, b]) => sum + Math.max(0, b - a) / 1000, 0);
  return { start, end, intervals, total };
}

function cents(monthly, seconds, denominator) {
  if (!denominator) return 0;
  return Number(BigInt(monthly) * BigInt(seconds) / BigInt(denominator));
}

function monthPlan(plans, key) {
  const first = civilDay(key + '-01');
  const entries = new Map();
  const projection = new Map();
  let index = 0;
  let active;
  let priorSeconds = 0;
  let monthSeconds = 0;
  const settled = new Map();
  for (let day = first; day < first + 31 * DAY; day += DAY) {
    const date = isoDay(day);
    if (!date.startsWith(key)) break;
    while (index + 1 < plans.length && plans[index + 1].from <= date) index++;
    const plan = plans[index];
    if (plan !== active) {
      // Freeze each past day's rate. A new plan replaces only the projection
      // from its effective day to month end, retaining prior scheduled hours.
      active = plan;
      monthSeconds = priorSeconds;
      for (let next = day; next < first + 31 * DAY; next += DAY) {
        const projectedDate = isoDay(next);
        if (!projectedDate.startsWith(key)) break;
        const work = shift(plan, next, projectedDate);
        projection.set(projectedDate, work);
        monthSeconds += work.total;
      }
    }
    const work = projection.get(date);
    const monthly = plan.monthlyCents;
    const dayCents = cents(monthly, work.total, monthSeconds);
    const currency = plan.currency ?? 'CNY';
    entries.set(date, { ...work, monthly, monthSeconds, dayCents, currency, prior: new Map(settled) });
    priorSeconds += work.total;
    if (date >= plans[0].from) settled.set(currency, (settled.get(currency) ?? 0) + dayCents);
  }
  return { entries, settled };
}

// Chrome storage returns fresh objects, while settings previews may edit the
// same object in place. Scope all derived state to the actual plan contents.
let cached;
function calendar(history) {
  if (!Array.isArray(history) || !history.length) throw new Error('请先填写薪酬计划。');
  const signature = JSON.stringify(history);
  if (cached?.signature === signature) return cached;
  for (const plan of history) {
    validatePlan(plan);
    if (plan.zone !== history[0].zone) throw new Error('历史计划必须使用相同的工作时区。');
  }
  const plans = JSON.parse(signature).sort((a, b) => a.from.localeCompare(b.from));
  const months = new Map();
  function month(key) {
    if (!months.has(key)) months.set(key, monthPlan(plans, key));
    return months.get(key);
  }
  cached = { signature, zone: plans[0].zone, from: plans[0].from, month, totals: new Map() };
  return cached;
}

function current(schedule, now) {
  const date = dateKey(now, schedule.zone);
  const entry = schedule.month(date.slice(0, 7)).entries.get(date);
  const { monthly, monthSeconds, start, end, total, intervals } = entry;
  const hourlyYuan = date >= schedule.from && monthSeconds ? monthly * 36 / monthSeconds : 0;
  if (date < schedule.from || !total) {
    return { date, currency: entry.currency, state: 'rest', remaining: 0, elapsed: 0, total: 0,
      earnedCents: 0, dayCents: 0, hourlyYuan, monthSeconds };
  }
  let state;
  if (now < start) state = 'before';
  else if (now >= end) state = 'after';
  else state = intervals.some(([a, b]) => now >= a && now < b) ? 'working' : 'break';
  const remaining = Math.max(0, Math.ceil(((state === 'before' ? start : end) - now) / 1000));
  const elapsed = intervals.reduce((sum, [a, b]) =>
    sum + Math.max(0, Math.floor((Math.min(now, b) - a) / 1000)), 0);
  return { date, currency: entry.currency, state, remaining, elapsed, total, earnedCents: cents(monthly, elapsed, monthSeconds),
    dayCents: entry.dayCents, hourlyYuan, monthSeconds };
}

export function snapshot(history, now = Date.now()) {
  return current(calendar(history), now);
}

export function cumulative(history, fromDate, now = Date.now(), currency) {
  const schedule = calendar(history);
  civilDay(fromDate);
  const first = fromDate < schedule.from ? schedule.from : fromDate;
  const today = current(schedule, now);
  if (first > today.date) return 0;
  currency ??= today.currency;
  const todayAmount = today.currency === currency ? today.earnedCents : 0;
  const key = first + currency;
  const cachedTotal = schedule.totals.get(key);
  if (cachedTotal?.through === today.date) return cachedTotal.prior + todayAmount;
  const endMonth = today.date.slice(0, 7);
  let month = first.slice(0, 7);
  let prior = -(schedule.month(month).entries.get(first).prior.get(currency) ?? 0);
  while (month < endMonth) {
    prior += schedule.month(month).settled.get(currency) ?? 0;
    month = isoDay(civilDay(month + '-01') + 31 * DAY).slice(0, 7);
  }
  prior += schedule.month(endMonth).entries.get(today.date).prior.get(currency) ?? 0;
  schedule.totals.set(key, { through: today.date, prior });
  return prior + todayAmount;
}
