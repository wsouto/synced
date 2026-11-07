importScripts('sessions.js');

async function updateBadge() {
  const devices = await chrome.sessions.getDevices();
  await chrome.action.setBadgeText({ text: badgeText(countDeviceTabs(devices)) });
  await chrome.action.setBadgeBackgroundColor({ color: '#85aef0' });
}

chrome.runtime.onStartup.addListener(updateBadge);
chrome.runtime.onInstalled.addListener(updateBadge);
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'updateBadge') updateBadge();
});
