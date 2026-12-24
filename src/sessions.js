// Pure helpers over chrome.sessions.getDevices() data, shared by the popup and
// the background service worker (unit-tested in test/popup.test.js).

function collectSessions(device) {
  const out = [];
  for (const session of device.sessions ?? []) {
    if (session.window) {
      const tabs = (session.window.tabs ?? []).filter((tab) => tab.sessionId);
      if (!tabs.length) continue;
      out.push({
        windowId: session.window.sessionId ?? null,
        tabs: tabs.map(displayTab),
      });
    } else if (session.tab && session.tab.sessionId) {
      out.push({
        windowId: null,
        tabs: [displayTab(session.tab)],
      });
    }
  }
  return out;
}

// Carry what the API exposes, null otherwise: the popup falls back to a
// position label for tabs without a title or url.
function displayTab(tab) {
  return {
    sessionId: tab.sessionId,
    title: tab.title || null,
    url: tab.url || null,
  };
}

function prepareSnapshot(devices) {
  const visible = [];
  let count = 0;
  for (const device of devices) {
    const sessions = collectSessions(device);
    if (!sessions.length) continue;
    for (const session of sessions) count += session.tabs.length;
    visible.push({ deviceName: device.deviceName, sessions });
  }
  return { visible, count, snapshot: JSON.stringify(visible) };
}

function badgeText(count) {
  return count > 99 ? '99+' : count ? String(count) : '';
}

if (typeof module !== 'undefined') {
  module.exports = { collectSessions, prepareSnapshot, badgeText };
}
