import { locale, formatMoney, paydayDistance } from './preferences.js';
import { translate } from './popup-strings.js';
import { snapshot, cumulative, dateKey } from './engine.js';
import { readState, defaultPlan, saveState, KEY } from './store.js';
import { drawWallet } from './wallet.js';

const $ = id => document.getElementById(id);
const tr = key => translate(key, locale(state?.language || 'system'));
const money = (cents, currency) => formatMoney(cents, currency, state?.language || 'system');
function label(id, text) {
 const control = $(id);
 control.title = text;
 control.setAttribute('aria-label',text);
}
function localize() {
 document.documentElement.lang = locale(state?.language || 'system');
 document.title = tr('brand');
 document.querySelector('h1').textContent = tr('brand');
 document.querySelector('.goals h2').textContent = tr('goals');
 for (const id of ['mode','edit','endDemo','setup','demo']) $(id).textContent = tr(id);
 for (const [id,key] of [['eye','privacy'],['panel','panel'],['settings','settings']]) label(id,tr(key));
 $('welcome').querySelector('h2').textContent = tr('welcomeTitle');
 $('welcome').querySelector('p').textContent = tr('welcomeBody');
 $('welcome').querySelector('small').textContent = tr('local');
 $('earnedLabel').textContent = tr('earned');
 for (const id of ['second','minute','hour']) $(id).parentNode.firstChild.textContent = tr(id);
 document.querySelector('.rates').setAttribute('aria-label',tr('estimate'));
 $('progress').querySelector('progress').setAttribute('aria-label',tr('progress'));
}
const popup = chrome.extension.getViews({ type: 'popup' }).includes(window);
document.body.classList.toggle('popup', popup);
let windowId;
let rateCurrency;
let requestedSetup = false;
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
  for (const id of ['dashboard', 'welcome', 'eye', 'mode', 'toast', 'switchView']) $(id).hidden = true;
  $('error').textContent = tr('error');
  $('error').hidden = false;
}

function countdown(seconds) {
  const values = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return values.map(part => String(part).padStart(2, '0')).join(':');
}

function rate(value, digits) {
  const min = 10 ** -digits;
  return (value > 0 && value < min ? '<' : '') + formatMoney(Math.max(value > 0 ? min : 0,value)*100, rateCurrency, state.language, digits);
}

function setRate(id, value) {
  $(id).textContent = value;
  $(id).classList.toggle('small', value.length > 10);
}

function renderGoals(today, now) {
  const { privacy, goals, history } = state;
  $('edit').hidden = privacy || !!demoStarted;
  $('more').hidden = privacy || goals.length <= 2;
  $('more').textContent = expanded ? tr('collapse') : tr('all') + ' · ' + goals.length;
  $('empty').hidden = !privacy && goals.length !== 0;
  $('empty').textContent = privacy ? tr('hidden') : tr('empty');
  const values = privacy ? [] : goals.map(goal => {
    const earned = goal.mode === 'daily' ? (rateCurrency === (goal.currency || 'CNY') ? today.earnedCents : 0) : cumulative(history, goal.from, now,goal.currency || 'CNY');
    const done = earned >= goal.cents;
    const label = goal.mode === 'daily' ? tr('daily') : tr('total');
    return {
      name: ['tea','meal','trip'].includes(goal.id) && goal.name === translate(goal.id,'zh') ? tr(goal.id) : goal.name, done,
      detail: label + ' · ' + (done ? tr('done') : tr('left') + ' ' + money(goal.cents - earned, goal.currency || 'CNY')),
      fraction: Math.min(1, earned / goal.cents)
    };
  });
  const total = values.filter(g => g.done).length;
  if (!privacy && reached !== undefined && total > reached) {
    message(tr('congrats'));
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
    rateCurrency = today.currency || 'CNY';
    const clockView = state.view === 'clock';
    $('date').textContent = new Intl.DateTimeFormat(locale(state.language), {month:'short',day:'numeric',weekday:'short',timeZone:'UTC'}).format(new Date(today.date+'T12:00:00Z'));
    $('status').textContent = tr(today.state);
    $('clockLabel').textContent = tr(today.state === 'before' ? 'start' : ['rest','after'].includes(today.state) ? 'schedule' : 'end');
    $('clock').textContent = ['rest','after'].includes(today.state) ? tr(today.state) : countdown(remaining);
    $('clock').hidden = $('clockLabel').hidden = !clockView;
    $('amount').parentNode.hidden = clockView;
    $('earnIcon').toggleAttribute('hidden',!clockView);
    $('clockIcon').toggleAttribute('hidden',clockView);
    label('switchView',tr(clockView ? 'toEarn' : 'toClock'));
    $('switchView').setAttribute('aria-pressed',String(clockView));
    const hidden = state.privacy;
    $('amount').textContent = hidden ? '•••' : money(earnedCents,rateCurrency);
    $('amount').classList.toggle('long',$('amount').textContent.length > 10);
    const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const days = paydayDistance(dateKey(now, localZone), state.payday);
    $('payHint').hidden = days == null;
    $('payHint').textContent = days == null ? '' : days === 0 ? tr('payToday') : tr('payday').replace('{n}',days);
    $('progress').hidden = hidden || !total;
    $('progress').querySelector('progress').value = hidden ? 0 : progress;
    $('percent').textContent = hidden ? '' : Math.floor(progress * 100) + '%';
    $('eye').setAttribute('aria-pressed', String(hidden));
    $('eye').querySelector('use').setAttribute('href', hidden ? '#i-hidden' : '#i-eye');
    drawWallet($('wallet'), progress, hidden);
    $('wallet').setAttribute('aria-label',hidden ? tr('hidden') : tr('progress')+' '+$('percent').textContent);
    setRate('second', hidden ? '•••' : rate(hourlyYuan / 3600, 4));
    setRate('minute', hidden ? '•••' : rate(hourlyYuan / 60, 2));
    setRate('hour', hidden ? '•••' : rate(hourlyYuan, 2));
    $('note').textContent = demoStarted ? tr('simulated') :
      hidden ? tr('hidden') : tr('estimate') + ' · ' + state.history[0].zone;
    renderGoals(today, now);
    timer = setTimeout(tick, 1010 - now % 1000);
  } catch (error) {
    fail(error);
  }
}

function render(next) {
  state = {language:'zh-CN', currency:'CNY', view:'earnings', payday:null, ...next};
  localize();
  const configured = !!state.history.length;
  clearTimeout(timer);
  reached = undefined;
  $('error').hidden = $('toast').hidden = true;
  $('mode').hidden = $('endDemo').hidden = !demoStarted;
  $('panel').hidden = !popup || !!demoStarted || !windowId;
  $('welcome').hidden = configured;
  $('switchView').hidden = $('eye').hidden = !configured;
  $('dashboard').hidden = !configured || document.hidden;
  if (configured) tick();
  else {
    drawWallet($('intro'), 0.62);
    $('intro').setAttribute('aria-label',tr('progress'));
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
    if (id === loadId && !demoStarted) {
      render(next);
      if (!requestedSetup && !next.history.length) {
        const sidePanel = !popup && !(await chrome.tabs.getCurrent()) && (await chrome.runtime.getContexts({contextTypes:['SIDE_PANEL'], documentUrls:[location.href]})).length > 0;
        if (popup || sidePanel) {
          requestedSetup = true;
          try { await chrome.runtime.sendMessage({type:'first-open'}); }
          catch { requestedSetup = false; }
        }
      }
    }
  } catch (error) {
    if (id === loadId && !demoStarted) fail(error);
  }
}

function startDemo() {
  demoStarted = Date.now();
  const from = '2026-01-05';
  const currency = state?.currency || 'CNY';
  const plan = { ...defaultPlan(), currency, from, zone: 'Asia/Shanghai', monthlyCents: 88000 };
  render({
    language: state?.language || 'system', view:'earnings', payday:null, history: [plan], privacy: false, goals: [
      { id:'tea', currency, name: '一杯奶茶', mode: 'daily', cents: 2000, from },
      { id:'meal', currency, name: '一顿好饭', mode: 'daily', cents: 5000, from }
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
async function changeSetting(id,changes) {
  const next = { ...state, ...changes };
  if (demoStarted) return render(next);
  $(id).disabled = true;
  try {
    await saveState(next);
    await refresh();
  } catch (error) {
    await refresh();
    message(tr('saveError'));
  } finally {
    $(id).disabled = false;
  }
}
$('eye').onclick = () => changeSetting('eye',{privacy:!state.privacy});
$('switchView').onclick = () => changeSetting('switchView',{view:state.view === 'clock' ? 'earnings' : 'clock'});
$('panel').onclick = async () => {
  try {
    await chrome.sidePanel.open({ windowId });
    window.close();
  } catch {
    message(tr('panel'));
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
if (new URLSearchParams(location.search).get('demo') === '1') {
  readState().then(saved => { state = saved; startDemo(); }).catch(fail);
}
else refresh();
