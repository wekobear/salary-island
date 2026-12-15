import { snapshot } from './engine.js';
import { readState, KEY } from './store.js';

import { introduceSettings, rememberExistingInstall } from './onboarding.js';

const alarm = 'work-progress';
let pending = Promise.resolve();

async function update() {
  let text = '';
  let enabled = false;
  try {
    const state = await readState();
    if (state.badge && !state.privacy && state.history.length) {
      const { total, elapsed } = snapshot(state.history);
      if (total) text = Math.floor(100 * elapsed / total) + '%';
      enabled = true;
    }
  } catch {
    // A damaged or newer schema must not leave an old progress badge visible.
  }
  await chrome.action.setBadgeText({ text });
  if (!enabled) {
    await chrome.alarms.clear(alarm);
  } else if (!(await chrome.alarms.get(alarm))) {
    await chrome.alarms.create(alarm, { periodInMinutes: 1 });
  }
}

function refresh() {
  pending = pending.catch(() => {}).then(update);
}

chrome.runtime.onInstalled.addListener(details => {
  if (details?.reason === 'update') rememberExistingInstall();
  refresh();
});
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || message?.type !== 'first-open') return;
  introduceSettings().then(opened => respond({ opened }), () => respond({ opened: false }));
  return true;
});
chrome.runtime.onStartup.addListener(refresh);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[KEY]) refresh();
});
chrome.alarms.onAlarm.addListener(event => {
  if (event.name === alarm) refresh();
});
chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
chrome.action.setBadgeBackgroundColor({ color: '#a5efbb' });
refresh();
