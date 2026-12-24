importScripts('sessions.js');

function setBadge(count) {
  return chrome.action.setBadgeText({ text: badgeText(count) });
}

async function refreshBadge() {
  await setBadge(countDeviceTabs(await chrome.sessions.getDevices()));
}

function start() {
  chrome.alarms.create('refreshBadge', { periodInMinutes: 5 }).catch(console.error);
  chrome.action.setBadgeBackgroundColor({ color: '#85aef0' }).catch(console.error);
  return refreshBadge().catch(console.error);
}

// Restoring a window can close the popup before the other restores finish.
async function restoreAll(ids) {
  const results = await Promise.allSettled(ids.map(id => chrome.sessions.restore(id)));
  const failed = results.filter(result => result.status === 'rejected').length;
  if (!failed) return '';
  const message = `Could not restore ${failed} of ${ids.length} synced sessions.`;
  await chrome.notifications.create({
    type: 'basic', iconUrl: 'icons/icon128.png', title: 'Synced Tabs', message,
  }).catch(console.error);
  return message;
}

chrome.runtime.onStartup.addListener(start);
chrome.runtime.onInstalled.addListener(start);
chrome.alarms.onAlarm.addListener(({ name }) => {
  if (name === 'refreshBadge') return refreshBadge().catch(console.error);
});
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type === 'updateBadge') setBadge(message.count).catch(console.error);
  if (message.type === 'restoreAll') {
    restoreAll(message.ids).then(respond, error => respond(error.message));
    return true;
  }
});
