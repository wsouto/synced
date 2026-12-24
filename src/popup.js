// Synced Tabs — toolbar popup listing the open tabs of other synced devices.
// Data source: chrome.sessions.getDevices(). The `tabs` permission in the
// manifest grants access to sensitive tab fields such as url/title. Session
// helpers live in sessions.js, loaded first by popup.html.

// --- popup UI ---

function renderDevice({ deviceName, sessions }) {
  const section = document.createElement('section');
  section.className = 'device';

  const header = document.createElement('header');
  const name = document.createElement('span');
  name.className = 'device-name';
  name.textContent = deviceName;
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
    const iconUrl = new URL(chrome.runtime.getURL('/_favicon/'));
    iconUrl.searchParams.set('pageUrl', tab.url);
    iconUrl.searchParams.set('size', '16');
    icon.src = iconUrl.href;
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
  const error = document.createElement('span');
  error.setAttribute('role', 'alert');
  button.addEventListener('click', async () => {
    error.textContent = '';
    try {
      await chrome.sessions.restore(tab.sessionId);
    } catch (err) {
      error.textContent = `Could not restore: ${err.message}`;
    }
  });
  li.append(button, error);
  return li;
}

// Which session ids "Open all" should restore: a window session covers all
// its tabs; only windowless (single-tab) sessions fall back to per-tab ids.
function restoreTargets(sessions) {
  const targets = [];
  for (const session of sessions) {
    if (session.windowId) targets.push(session.windowId);
    else for (const tab of session.tabs) targets.push(tab.sessionId);
  }
  return targets;
}

async function restoreDeviceSessions(sessions) {
  const error = document.getElementById('restore-error');
  error.textContent = '';
  try {
    error.textContent = await chrome.runtime.sendMessage({
      type: 'restoreAll', ids: restoreTargets(sessions),
    });
  } catch (err) {
    error.textContent = `Could not restore sessions: ${err.message}`;
  }
}

function emptyParagraph(text) {
  const p = document.createElement('p');
  p.className = 'empty';
  p.textContent = text;
  return p;
}

function showRetry(root, message) {
  const paragraph = emptyParagraph(message);
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = 'Refresh';
  retry.addEventListener('click', main, { once: true });
  paragraph.append(retry);
  root.replaceChildren(paragraph);
}

async function main() {
  const root = document.getElementById('devices');
  const deadline = Date.now() + 30000;
  let previous;
  let count = 0;
  do {
    let devices;
    try {
      devices = await chrome.sessions.getDevices();
    } catch (err) {
      if (!count) showRetry(root, `Could not read synced sessions: ${err.message}`);
      else console.error(err);
      return;
    }
    count = 0;
    const visible = [];
    for (const device of devices) {
      const sessions = collectSessions(device);
      if (!sessions.length) continue;
      for (const session of sessions) count += session.tabs.length;
      visible.push({ deviceName: device.deviceName, sessions });
    }
    // Keep focus, scroll position and restore errors when nothing changed.
    const snapshot = JSON.stringify(visible);
    if (snapshot !== previous) {
      root.replaceChildren(...visible.map(renderDevice));
      if (!count) root.append(emptyParagraph('No synced tabs yet. Checking for up to 30 seconds…'));
      chrome.runtime.sendMessage({ type: 'updateBadge', count, visible }).catch(console.error);
      previous = snapshot;
    }
    if (Date.now() >= deadline) break;
    await new Promise(resolve => setTimeout(resolve, 3000));
  } while (true);
  if (!count) showRetry(root, 'No synced tabs found. Check that Open Tabs is enabled on both devices at brave://settings/braveSync.');
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', main);
}
if (typeof module !== 'undefined') {
  module.exports = { restoreTargets };
}
