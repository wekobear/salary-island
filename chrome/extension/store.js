import { seal, unseal } from './vault.js';
import { dateKey, validatePlan } from './engine.js';

import { currencies, languages, defaultCurrency } from './preferences.js';

export const KEY = 'salaryIsland';
const SCHEMA = 1;

export function defaultPlan() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
  return {
    from: dateKey(Date.now(), zone), monthlyCents: 0, zone,
    days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00',
    hasBreak: true, paidBreak: false, breakStart: '12:00', breakEnd: '13:00', exceptions: {}
  };
}

function initial(revision = 0) {
  return {
    schema: SCHEMA, revision, language: 'system', currency: defaultCurrency(), view: 'earnings', payday: null, privacy: false, badge: true, history: [],
    goals: [
      { id: 'tea', name: '一杯奶茶', cents: 2000, mode: 'daily', from: '' },
      { id: 'meal', name: '一顿好饭', cents: 5000, mode: 'daily', from: '' },
      { id: 'trip', name: '周末去海边', cents: 150000, mode: 'cumulative', from: '' }
    ]
  };
}

function check(state) {
  if (state?.schema !== SCHEMA || !Number.isSafeInteger(state.revision) || state.revision < 0 ||
      typeof state.privacy !== 'boolean' || typeof state.badge !== 'boolean' ||
      !Array.isArray(state.history) || !Array.isArray(state.goals)) {
    throw new Error('无法识别本地设置，原数据已保留。请检查扩展版本。');
  }
  if ((state.language !== undefined && !languages.includes(state.language)) ||
      (state.currency !== undefined && !currencies.includes(state.currency)) ||
      (state.view !== undefined && !['earnings', 'clock'].includes(state.view)) ||
      (state.payday != null && !(Number.isInteger(state.payday) && state.payday >= 1 && state.payday <= 31))) {
    throw new Error('无法识别本地设置，原数据已保留。请检查扩展版本。');
  }
  let previous = '';
  for (const plan of state.history) {
    validatePlan(plan);
    if ((plan.currency !== undefined && !currencies.includes(plan.currency)) || plan.from <= previous || plan.zone !== state.history[0].zone) {
      throw new Error('计划日期或时区不一致，未覆盖原数据。');
    }
    previous = plan.from;
  }
  const ids = new Set();
  if (state.goals.length > 5) throw new Error('最多设置五个目标。');
  for (const goal of state.goals) {
    if ((goal.currency !== undefined && !currencies.includes(goal.currency)) || typeof goal.id !== 'string' || !goal.id || ids.has(goal.id) ||
        typeof goal.name !== 'string' || !goal.name.trim() || [...goal.name].length > 16 ||
        !Number.isSafeInteger(goal.cents) || goal.cents < 1 || goal.cents > 100_000_000_000 ||
        !['daily', 'cumulative'].includes(goal.mode)) {
      throw new Error('请检查目标名称、金额和累计方式。');
    }
    ids.add(goal.id);
    if (state.history.length || goal.from) {
      if (!/^\d{4}-\d\d-\d\d$/.test(goal.from) ||
          dateKey(Date.parse(goal.from + 'T00:00:00Z'), 'UTC') !== goal.from) {
        throw new Error('目标起始日期无效。');
      }
    }
  }
  return state;
}

async function writeLocked(state) {
  await chrome.storage.local.set({ [KEY]: await seal(state) });
}

async function readLocked() {
  const value = (await chrome.storage.local.get(KEY))[KEY];
  if (value === undefined) return initial();
  if (value?.schema === SCHEMA) {
    // Upgrade v1.0.0 once, without changing revisions or racing a concurrent edit.
    // Keep the original intact on validation, encryption or storage failure.
    const previous = check(value);
    await writeLocked(previous);
    return previous;
  }
  return check(await unseal(value));
}

export function readState() {
  return navigator.locks.request(KEY, readLocked);
}

// A storage update can originate in a popup, a side panel or several settings
// tabs. Serialize the read/compare/write cycle across all extension documents.
function commit(revision, next) {
  return navigator.locks.request(KEY, async () => {
    const current = await readLocked();
    if (current.revision !== revision) {
      throw new Error('另一处已更新设置，请刷新后重试。');
    }
    const state = next(current);
    state.revision = revision + 1;
    check(state);
    await writeLocked(state);
    return state;
  });
}

export function saveState(value) {
  const next = structuredClone(value);
  return commit(next.revision, () => {
    if (next.history.length) {
      for (const goal of next.goals) {
        if (!goal.from) {
          goal.from = next.history[0].from;
          goal.currency ??= next.history[0].currency ?? 'CNY';
        }
      }
    }
    return next;
  });
}

export function clearState(revision) {
  // Keep only a revision and fresh defaults, preventing a stale tab from
  // resurrecting the salary after the user has cleared it.
  return commit(revision, () => initial());
}
