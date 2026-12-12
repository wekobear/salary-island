import { clearState, defaultPlan, readState, saveState } from './store.js';
import { dateKey, snapshot, validatePlan } from './engine.js';

const byId = id => document.getElementById(id);
const pages = {
  plan: ['薪酬与作息', '填好月薪和工作时间，看看每小时能赚多少。', 'planForm'],
  goals: ['快乐清单', '给喜欢的东西定个目标。每个目标独立计算，不扣除收入。', 'goalForm'],
  privacy: ['偏好与隐私', '这里的开关会立即生效。', 'preferences'],
};
const money = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' });
const timeFields = ['start', 'end', 'breakStart', 'breakEnd'];
let state;
let exceptions;
let preview;
let busy = false;
let changedDuringSave = false;
let dirtyPlan = false;
let dirtyGoals = false;
let conflict = false;

function notify(text = '', error = false) {
  const status = byId('status');
  status.textContent = text;
  status.classList.toggle('error', error);
  if (text) status.scrollIntoView({ block: 'nearest' });
}

function showPage() {
  const hash = location.hash.slice(1);
  const key = Object.hasOwn(pages, hash) ? hash : 'plan';
  const [title, subtitle] = pages[key];
  const locked = state.privacy && key !== 'privacy';
  if (state.privacy) invalidatePreview();
  byId('heading').textContent = title;
  byId('subtitle').textContent = locked ? '隐私模式下只显示时间信息。' : subtitle;
  byId('locked').hidden = !locked;
  for (const [page, [, , panel]] of Object.entries(pages)) {
    byId(panel).hidden = locked || page !== key;
    const link = document.querySelector('nav [href="#' + page + '"]');
    if (page === key) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  byId('privacyToggle').checked = state.privacy;
  byId('badgeToggle').checked = state.badge;
  notify();
}

function cents(value) {
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) throw new Error('请输入正数金额，最多保留两位小数。');
  const [whole, decimal = ''] = trimmed.split('.');
  const amount = Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
  if (amount < 1 || amount > 100_000_000_000) throw new Error('金额须大于零且不超过 10 亿元。');
  return amount;
}

function updateBreak() {
  const off = !byId('hasBreak').checked;
  byId('breakTimes').hidden = off;
  byId('paidRow').hidden = off;
  byId('breakStart').disabled = off;
  byId('breakEnd').disabled = off;
}

function invalidatePreview() {
  preview = null;
  byId('estimate').hidden = true;
  byId('daily').textContent = '';
  byId('hourly').textContent = '';
  byId('savePlan').hidden = true;
  byId('preview').hidden = false;
  byId('preview').textContent = state.history.length ? '预览变更' : '看看我的时薪';
}

function planChanged() {
  dirtyPlan = true;
  invalidatePreview();
  updateBreak();
  notify();
}

function renderExceptions() {
  const list = byId('exceptions');
  list.replaceChildren();
  for (const date of Object.keys(exceptions).sort()) {
    const item = document.createElement('li');
    item.className = 'row';
    item.textContent = date + (exceptions[date] ? ' · 补班' : ' · 休息');
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '移除';
    remove.setAttribute('aria-label', '移除 ' + date + ' 的临时安排');
    remove.addEventListener('click', () => {
      delete exceptions[date];
      renderExceptions();
      planChanged();
    });
    item.append(remove);
    list.append(item);
  }
}

function fillPlan() {
  const plan = state.history.at(-1) ?? defaultPlan();
  byId('salary').value = plan.monthlyCents ? (plan.monthlyCents / 100).toFixed(2) : '';
  for (const key of [...timeFields, 'zone']) byId(key).value = plan[key];
  byId('zone').disabled = state.history.length > 0;
  byId('zoneHint').textContent = state.history.length
    ? '已有历史计划。为保证每天的收入按同一时区结算，工作时区已锁定。'
    : '首次保存后，工作时区将锁定。节假日请在下方手动设置。';
  byId('hasBreak').checked = plan.hasBreak;
  byId('paidBreak').checked = plan.paidBreak;
  for (const button of byId('days').children) {
    button.setAttribute('aria-pressed', String(plan.days.includes(Number(button.value))));
  }
  exceptions = { ...plan.exceptions };
  byId('exceptionDate').value = '';
  byId('exceptionDate').min = dateKey(Date.now(), plan.zone);
  renderExceptions();
  updateBreak();
  invalidatePreview();
  dirtyPlan = false;
}

function proposedHistory() {
  const zone = byId('zone').value.trim();
  const from = dateKey(Date.now(), zone);
  const plan = {
    from, zone, monthlyCents: cents(byId('salary').value),
    days: [...byId('days').children].filter(day => day.ariaPressed === 'true').map(day => Number(day.value)),
    hasBreak: byId('hasBreak').checked,
    paidBreak: byId('paidBreak').checked,
    exceptions: { ...exceptions },
  };
  for (const field of timeFields) plan[field] = byId(field).value || defaultPlan()[field];
  validatePlan(plan);
  const history = state.history.filter(old => old.from !== from);
  return [...history, plan].sort((a, b) => a.from.localeCompare(b.from));
}

function updateGoalCount() {
  const count = byId('goalRows').childElementCount;
  byId('count').textContent = count + ' / 5';
  byId('emptyGoals').hidden = count !== 0;
  byId('addGoal').disabled = count >= 5;
}

function addGoal(goal) {
  const row = byId('goalTemplate').content.firstElementChild.cloneNode(true);
  row.dataset.id = goal?.id ?? crypto.randomUUID();
  row.querySelector('.name').value = goal?.name ?? '';
  row.querySelector('.amount').value = goal?.cents ? (goal.cents / 100).toFixed(2) : '';
  row.querySelector('.mode').value = goal?.mode ?? 'daily';
  row.querySelector('.remove').addEventListener('click', () => {
    row.remove();
    dirtyGoals = true;
    updateGoalCount();
    notify();
  });
  byId('goalRows').append(row);
  if (!goal) row.querySelector('.name').focus();
}

function fillGoals() {
  byId('goalRows').replaceChildren();
  state.goals.forEach(addGoal);
  updateGoalCount();
  dirtyGoals = false;
}

function renderAll(next) {
  state = next;
  conflict = false;
  byId('conflict').hidden = true;
  fillPlan();
  fillGoals();
  showPage();
}

async function syncExternal() {
  if (busy) {
    changedDuringSave = true;
    return;
  }
  try {
    const latest = await readState();
    if (busy) {
      changedDuringSave = true;
      return;
    }
    if (latest.revision === state.revision) return;
    // A reset in another tab must also discard any drafts based on the deleted records.
    const cleared = state.history.length > 0 && latest.history.length === 0;
    if (cleared || (!dirtyPlan && !dirtyGoals)) {
      renderAll(latest);
      return;
    }
    // Keep drafts local and their original revision. Never silently overwrite a newer plan.
    conflict = true;
    state.privacy = latest.privacy;
    state.badge = latest.badge;
    invalidatePreview();
    showPage();
    byId('conflict').hidden = false;
    byId('conflict').scrollIntoView({ block: 'nearest' });
  } catch (error) {
    notify(error.message, true);
  }
}

async function persist(changes, saved, reset = false) {
  if (busy) return;
  if (conflict) {
    showPage();
    byId('conflict').scrollIntoView({ block: 'nearest' });
    return;
  }
  busy = true;
  document.querySelector('main').inert = true;
  try {
    if (reset) {
      renderAll(await clearState(state.revision));
    } else {
      state = await saveState({ ...state, ...changes });
      if (changes.history) fillPlan();
      if (changes.goals || (changes.history && !dirtyGoals)) fillGoals();
      showPage();
    }
    notify(saved);
    if (changes.history) {
      const link = document.createElement('a');
      link.href = 'popup.html';
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = '查看面板 ↗';
      byId('status').append(link);
    }
  } catch (error) {
    showPage();
    notify(error.message, true);
    changedDuringSave = true;
  } finally {
    document.querySelector('main').inert = false;
    busy = false;
    if (changedDuringSave) {
      changedDuringSave = false;
      await syncExternal();
    }
  }
}

function bindControls() {
  for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = String(day);
    button.textContent = '日一二三四五六'[day];
    button.setAttribute('aria-label', '周' + button.textContent);
    button.addEventListener('click', () => {
      button.ariaPressed = String(button.ariaPressed !== 'true');
      planChanged();
    });
    byId('days').append(button);
  }
  byId('zone').addEventListener('focus', () => {
    const zones = Intl.supportedValuesOf('timeZone').map(zone => new Option(zone));
    byId('zones').replaceChildren(...zones);
  }, { once: true });
  byId('planForm').addEventListener('input', planChanged);
  byId('zone').addEventListener('change', () => {
    try { byId('exceptionDate').min = dateKey(Date.now(), byId('zone').value.trim()); }
    catch (error) { notify(error.message, true); }
  });
  byId('addException').addEventListener('click', () => {
    try {
      const date = byId('exceptionDate').value;
      const today = dateKey(Date.now(), byId('zone').value.trim());
      if (!date || date < today) throw new Error('请选择今天或以后的日期。');
      exceptions[date] = byId('exceptionType').value === 'work';
      byId('exceptionDate').value = '';
      renderExceptions();
      planChanged();
    } catch (error) { notify(error.message, true); }
  });
  byId('planForm').addEventListener('submit', event => {
    event.preventDefault();
    try {
      const history = proposedHistory();
      const result = snapshot(history, Date.now());
      if (!result.monthSeconds) throw new Error('本月没有计薪时间，请检查工作日或临时安排。');
      preview = { history, date: result.date };
      byId('daily').textContent = money.format(result.dayCents / 100);
      byId('hourly').textContent = money.format(result.hourlyYuan);
      byId('estimate').hidden = false;
      byId('preview').hidden = true;
      byId('savePlan').hidden = false;
      byId('savePlan').focus();
      notify();
    } catch (error) { notify(error.message, true); }
  });
  byId('savePlan').addEventListener('click', () => {
    try {
      if (!preview || preview.date !== dateKey(Date.now(), preview.history[0].zone)) {
        invalidatePreview();
        throw new Error('日期或计划已变化，请重新预览。');
      }
      persist({ history: preview.history }, '薪酬与作息已保存。');
    } catch (error) { notify(error.message, true); }
  });

  byId('goalForm').addEventListener('input', () => { dirtyGoals = true; notify(); });
  byId('addGoal').addEventListener('click', () => {
    dirtyGoals = true;
    addGoal();
    updateGoalCount();
    notify();
  });
  byId('goalForm').addEventListener('submit', event => {
    event.preventDefault();
    try {
      if (!state.history.length) throw new Error('请先在「薪酬与作息」保存月薪和作息。');
      const today = dateKey(Date.now(), state.history[0].zone);
      const goals = [...byId('goalRows').children].map(row => {
        const name = row.querySelector('.name').value.trim();
        if (!name) throw new Error('请填写目标名称。');
        const id = row.dataset.id;
        const mode = row.querySelector('.mode').value;
        const previous = state.goals.find(goal => goal.id === id);
        const continuing = mode === 'cumulative' && previous?.mode === 'cumulative';
        return {
          id, name, mode, cents: cents(row.querySelector('.amount').value),
          from: continuing && previous.from ? previous.from : today,
        };
      });
      persist({ goals }, '快乐清单已保存。');
    } catch (error) { notify(error.message, true); }
  });

  byId('privacyToggle').addEventListener('change', event => persist({ privacy: event.target.checked }, '隐私偏好已保存。'));
  byId('badgeToggle').addEventListener('change', event => persist({ badge: event.target.checked }, '工具栏偏好已保存。'));
  byId('unhide').addEventListener('click', () => persist({ privacy: false }, '隐私模式已关闭。'));
  byId('clear').addEventListener('click', () => byId('clearDialog').showModal());
  byId('cancelClear').addEventListener('click', () => byId('clearDialog').close());
  byId('confirmClear').addEventListener('click', () => {
    byId('clearDialog').close();
    persist({}, '本机数据已清除。', true);
  });
  byId('reload').addEventListener('click', () => location.reload());
  window.addEventListener('hashchange', () => {
    showPage();
    window.scrollTo(0, 0);
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && Object.hasOwn(changes, 'salaryIsland')) syncExternal();
  });
}

try {
  const initial = await readState();
  bindControls();
  renderAll(initial);
} catch (error) {
  notify(error.message, true);
}
