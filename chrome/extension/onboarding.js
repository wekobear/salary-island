// Chrome reuses an existing standalone options tab. Serialize first-open
// requests from the toolbar and side panel across service worker restarts.
const marker = 'setupIntroduced';
export function introduceSettings() {
  return navigator.locks.request(marker, async () => {
    const stored = await chrome.storage.local.get([marker, 'salaryIsland']);
    if (stored[marker] || stored.salaryIsland !== undefined) return false;
    await chrome.runtime.openOptionsPage();
    await chrome.storage.local.set({ [marker]: true });
    return true;
  });
}

export function rememberExistingInstall() {
  return chrome.storage.local.set({ [marker]: true });
}
