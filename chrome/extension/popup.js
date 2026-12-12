import { snapshot, cumulative } from './engine.js';
import { readState, defaultPlan, saveState, KEY } from './store.js';
import { drawWallet } from './wallet.js';

const $ = id => document.getElementById(id);
const currency = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' });
const money = cents => currency.format(cents / 100);
const statusLabels = {
  before: ['还没上班', '距上班还有'],
  working: ['计薪中', '距下班还有'],
  break: ['午休中', '距下班还有'],
  after: ['已下班', '今天的工作已结束'],
  rest: ['休息日', '今天的安排']
};
const popup = chrome.extension.getViews({ type: 'popup' }).includes(window);
document.body.classList.toggle('popup', popup);
let windowId;
let state;
let demoStarted;
let expanded = false;
let timer;
let toastTimer;
let lastGoals = '';
let reached;
let loadId = 0;

function message(text) {
  clearTimeout(toastTimer);
  $('toast').hidden = false;
  $('toast').textContent = text;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2600);
}

function fail(error) {
  clearTimeout(timer);
  for (const id of ['dashboard', 'welcome', 'eye', 'mode', 'toast']) $(id).hidden = true;
  $('error').textContent = error.message || '加载失败，请重新打开。';
  $('error').hidden = false;
}

function countdown(seconds) {
  const values = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return values.map(part => String(part).padStart(2, '0')).join(':');
}

function rate(value, digits) {
  const min = 10 ** -digits;
  return (value && value < min ? '<¥' + min.toFixed(digits) : '¥' + value.toFixed(digits));
}

function setRate(id, value) {
  $(id).textContent = value;
  $(id).classList.toggle('small', value.length > 10);
}

function renderGoals(today, now) {
  const { privacy, goals, history } = state;
  $('edit').hidden = privacy || !!demoStarted;
  $('more').hidden = privacy || goals.length <= 2;
  $('more').textContent = expanded ? '收起清单' : '查看全部 · ' + goals.length;
  $('empty').hidden = !privacy && goals.length !== 0;
  $('empty').textContent = privacy ? '金额和目标已隐藏，只管等下班。' : '给今天加一点小期待吧。';
  const values = privacy ? [] : goals.map(goal => {
    const earned = goal.mode === 'daily' ? today.earnedCents : cumulative(history, goal.from, now);
    const done = earned >= goal.cents;
    const label = goal.mode === 'daily' ? '今日' : '累计';
    return {
      name: goal.name, done,
      detail: label + (done ? '已达成' : ' · 还差 ' + money(goal.cents - earned)),
      fraction: Math.min(1, earned / goal.cents)
    };
  });
  const total = values.filter(g => g.done).length;
  if (!privacy && reached !== undefined && total > reached) {
    message(demoStarted ? '奶茶目标达成！今天多了一点甜。' : '又完成了一个小目标！');
    $('wallet').classList.add('celebrate');
  }
  reached = privacy ? undefined : total;
  const visible = expanded ? values : values.sort((a, b) => a.done - b.done).slice(0, 2);
  const signature = JSON.stringify(visible);
  if (lastGoals === signature) return;
  lastGoals = signature;
  const nodes = visible.map(value => {
    const row = $('goal').content.firstElementChild.cloneNode(true);
    row.classList.toggle('done', value.done);
    if (value.done) row.querySelector('use').setAttribute('href', '#i-done');
    row.querySelector('b').textContent = value.name;
    row.querySelector('small').textContent = value.detail;
    row.querySelector('progress').value = value.fraction;
    row.querySelector('progress').setAttribute('aria-label', value.name);
    return row;
  });
  $('list').replaceChildren(...nodes);
}

function tick() {
  clearTimeout(timer);
  if (!state?.history.length || document.hidden) return;
  try {
    const now = demoStarted
      ? Date.parse('2026-01-05T13:59:55+08:00') + Date.now() - demoStarted : Date.now();
    const today = snapshot(state.history, now);
    const { elapsed, total, hourlyYuan, earnedCents, remaining } = today;
    const progress = total ? elapsed / total : 0;
    const [, month, day] = today.date.split('-');
    const weekday = new Date(today.date + 'T00:00:00Z').getUTCDay();
    $('date').textContent = Number(month) + ' 月 ' + Number(day) + ' 日 · 周' + '日一二三四五六'[weekday];
    $('status').textContent = statusLabels[today.state][0];
    $('clockLabel').textContent = statusLabels[today.state][1];
    $('clock').textContent = today.state === 'rest' ? '好好休息' :
      today.state === 'after' ? '生活时间' : countdown(remaining);
    const hidden = state.privacy;
    $('amount').textContent = hidden ? '¥•••' : money(earnedCents);
    $('progress').hidden = hidden || !total;
    $('progress').querySelector('progress').value = hidden ? 0 : progress;
    $('percent').textContent = hidden ? '' : Math.floor(progress * 100) + '%';
    $('eye').setAttribute('aria-pressed', String(hidden));
    $('eye').querySelector('use').setAttribute('href', hidden ? '#i-hidden' : '#i-eye');
    drawWallet($('wallet'), progress, hidden);
    setRate('second', hidden ? '•••' : rate(hourlyYuan / 3600, 4));
    setRate('minute', hidden ? '•••' : rate(hourlyYuan / 60, 2));
    setRate('hour', hidden ? '•••' : rate(hourlyYuan, 2));
    $('note').textContent = demoStarted ? '演示使用虚构数据，不会保存' :
      hidden ? '隐私模式已开启' : '按工作时间估算 · ' + state.history[0].zone;
    renderGoals(today, now);
    timer = setTimeout(tick, 1010 - now % 1000);
  } catch (error) {
    fail(error);
  }
}

function render(next) {
  state = next;
  const configured = !!state.history.length;
  clearTimeout(timer);
  reached = undefined;
  $('error').hidden = $('toast').hidden = true;
  $('mode').hidden = $('endDemo').hidden = !demoStarted;
  $('panel').hidden = !popup || !!demoStarted || !windowId;
  $('welcome').hidden = configured;
  $('eye').hidden = !configured;
  $('dashboard').hidden = !configured || document.hidden;
  if (configured) tick();
  else {
    drawWallet($('intro'), 0.62);
    $('list').replaceChildren();
    lastGoals = '';
    for (const id of ['amount', 'clock', 'hour', 'minute', 'second', 'percent', 'note']) $(id).textContent = '';
    drawWallet($('wallet'), 0, true);
  }
}

async function refresh() {
  const id = ++loadId;
  try {
    const next = await readState();
    if (id === loadId && !demoStarted) render(next);
  } catch (error) {
    if (id === loadId && !demoStarted) fail(error);
  }
}

function startDemo() {
  demoStarted = Date.now();
  const from = '2026-01-05';
  const plan = { ...defaultPlan(), from, zone: 'Asia/Shanghai', monthlyCents: 88000 };
  render({
    history: [plan], privacy: false, goals: [
      { name: '一杯奶茶', mode: 'daily', cents: 2000, from },
      { name: '一顿好饭', mode: 'daily', cents: 5000, from }
    ]
  });
}

$('settings').onclick = $('setup').onclick = () => chrome.runtime.openOptionsPage();
$('edit').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('options.html#goals') });
$('wallet').onanimationend = () => $('wallet').classList.remove('celebrate');
$('demo').onclick = startDemo;
$('endDemo').onclick = () => {
  demoStarted = null;
  history.replaceState(null, '', 'popup.html');
  refresh();
};
$('more').onclick = () => { expanded = !expanded; tick(); };
$('eye').onclick = async () => {
  const next = { ...state, privacy: !state.privacy };
  if (demoStarted) return render(next);
  $('eye').disabled = true;
  try {
    await saveState(next);
    await refresh();
  } catch (error) {
    await refresh();
    message(error.message);
  } finally {
    $('eye').disabled = false;
  }
};
$('panel').onclick = async () => {
  try {
    await chrome.sidePanel.open({ windowId });
    window.close();
  } catch {
    message('请在 Chrome 侧边栏中选择「薪动日常」。');
  }
};

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[KEY] && !demoStarted) {
    $('dashboard').hidden = true;
    refresh();
  }
});
document.addEventListener('visibilitychange', () => {
  clearTimeout(timer);
  if (document.hidden) $('dashboard').hidden = true;
  else if (demoStarted) render(state);
  else refresh();
});
if (popup) {
  chrome.windows.getCurrent().then(win => {
    windowId = win.id;
    $('panel').hidden = !!demoStarted;
  });
}
if (new URLSearchParams(location.search).get('demo') === '1') startDemo();
else refresh();
