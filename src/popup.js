// Synced Tabs — toolbar popup listing the open tabs of other synced devices.
// Data source: chrome.sessions.getDevices(). The `tabs` permission in the
// manifest grants access to sensitive tab fields such as url/title. Session
// helpers live in sessions.js, loaded first by popup.html.

// --- popup UI ---

const EMPTY_MESSAGE =
  'No synced device tabs right now. Tabs open on your other devices ' +
  '(via browser sync) will appear here — this list keeps refreshing ' +
  'automatically for a while.';

function renderDevices(devices, root) {
  root.replaceChildren();
  // Devices with no open tabs are hidden: nothing actionable on them.
  const withTabs = devices.filter(deviceHasTabs);
  if (withTabs.length === 0) {
    root.append(emptyParagraph(EMPTY_MESSAGE));
    return;
  }
  for (const device of withTabs) root.append(renderDevice(device));
}

function renderDevice(device) {
  const sessions = collectSessions(device);
  const section = document.createElement('section');
  section.className = 'device';

  const header = document.createElement('header');
  const name = document.createElement('span');
  name.className = 'device-name';
  name.textContent = device.deviceName;
  const openAll = document.createElement('button');
  openAll.className = 'open-all';
  openAll.type = 'button';
  openAll.textContent = 'Open all';
  openAll.addEventListener('click', () => restoreDeviceSessions(sessions));
  header.append(name, openAll);

  const list = document.createElement('ul');
  let index = 0;
  for (const session of sessions) {
    for (const tab of session.tabs) {
      index += 1;
      list.append(renderTabRow(tab, index));
    }
  }

  section.append(header, list);
  return section;
}

// Real page title/address when the browser exposes them; position label
// otherwise. Restoring still pulls the true page from the session model.
function renderTabRow(tab, index) {
  const li = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tab';
  if (tab.url) {
    const icon = document.createElement('img');
    icon.className = 'tab-icon';
    icon.alt = '';
    icon.width = 16;
    icon.height = 16;
    if (tab.favIconUrl) {
      icon.src = tab.favIconUrl;
    } else {
      const iconUrl = new URL(chrome.runtime.getURL('/_favicon/'));
      iconUrl.searchParams.set('pageUrl', tab.url);
      iconUrl.searchParams.set('size', '16');
      icon.src = iconUrl.href;
    }
    icon.addEventListener('error', () => icon.remove(), { once: true });
    button.append(icon);
  }
  const content = document.createElement('span');
  content.className = 'tab-content';
  const title = document.createElement('span');
  title.className = 'tab-title';
  title.textContent = tab.title ?? `Tab ${index}`;
  content.append(title);
  if (tab.url) {
    const url = document.createElement('span');
    url.className = 'tab-url';
    url.textContent = tab.url;
    content.append(url);
  }
  button.append(content);
  button.addEventListener('click', () => restoreTab(tab.sessionId, button));
  li.append(button);
  return li;
}

function restoreTab(tabId, row) {
  chrome.sessions.restore(tabId, () => {
    const error = chrome.runtime.lastError?.message;
    if (error) showRowError(row, error);
  });
}

// Which session ids "Open all" should restore: a window session covers all
// its tabs; only windowless (single-tab) sessions fall back to per-tab ids.
function restoreTargets(sessions) {
  const targets = [];
  for (const session of sessions) {
    if (session.windowId) targets.push(session.windowId);
    else targets.push(...session.tabIds);
  }
  return targets;
}

function restoreDeviceSessions(sessions) {
  // Fire all restores in one tick: opening the first window shifts focus and
  // closes the popup, which would kill any restore still queued in JS.
  Promise.all(restoreTargets(sessions).map(quietRestore));
}

function quietRestore(sessionId) {
  return new Promise((resolve) => {
    chrome.sessions.restore(sessionId, () => resolve(chrome.runtime.lastError));
  });
}

function showRowError(row, message) {
  const url = row.querySelector('.tab-url');
  if (url) url.textContent = `Could not restore: ${message}`;
}

function emptyParagraph(text) {
  const p = document.createElement('p');
  p.className = 'empty';
  p.textContent = text;
  return p;
}

async function main() {
  const root = document.getElementById('devices');
  try {
    let devices = await chrome.sessions.getDevices();
    await chrome.runtime.sendMessage({ type: 'updateBadge' });
    renderDevices(devices, root);
    // Refresh in the background for a while: sync data can lag browser
    // startup, and getDevices() returns whatever is synced at call time.
    const deadline = Date.now() + 30000;
    while (!devices.some(deviceHasTabs) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      devices = await chrome.sessions.getDevices();
      await chrome.runtime.sendMessage({ type: 'updateBadge' });
      renderDevices(devices, root);
    }
  } catch (err) {
    root.replaceChildren();
    root.append(emptyParagraph(`Could not read synced sessions: ${err.message}`));
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', main);
}
if (typeof module !== 'undefined') {
  module.exports = { restoreTargets };
}
