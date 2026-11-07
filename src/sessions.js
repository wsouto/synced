// Pure helpers over chrome.sessions.getDevices() data, shared by the popup and
// the background service worker (unit-tested in test/popup.test.js).

function collectSessions(device) {
  const out = [];
  for (const session of device.sessions ?? []) {
    if (session.window) {
      const tabs = (session.window.tabs ?? []).filter((tab) => tab.sessionId);
      out.push({
        windowId: session.window.sessionId ?? null,
        tabIds: tabs.map((tab) => tab.sessionId),
        tabs: tabs.map(displayTab),
      });
    } else if (session.tab && session.tab.sessionId) {
      out.push({
        windowId: null,
        tabIds: [session.tab.sessionId],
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
    ...(tab.favIconUrl ? { favIconUrl: tab.favIconUrl } : {}),
  };
}

function deviceHasTabs(device) {
  return collectSessions(device).some((session) => session.tabIds.length > 0);
}

function countDeviceTabs(devices) {
  return devices.reduce(
    (count, device) => count + collectSessions(device).reduce(
      (total, session) => total + session.tabIds.length,
      0,
    ),
    0,
  );
}

function badgeText(count) {
  return count > 99 ? '99+' : count ? String(count) : '';
}

if (typeof module !== 'undefined') {
  module.exports = { collectSessions, deviceHasTabs, countDeviceTabs, badgeText };
}
