importScripts('sessions.js');

let snapshotQueue = Promise.resolve();
let refreshVersion = 0;
let spinning = false;

async function spinIcon() {
  if (spinning) return;
  spinning = true;
  let image;
  try {
    image = await createImageBitmap(await (await fetch('icons/icon128.png')).blob());
    const canvas = new OffscreenCanvas(128, 128);
    const context = canvas.getContext('2d');
    for (let frame = 0; frame < 12; frame++) {
      context.clearRect(0, 0, 128, 128);
      context.save();
      context.translate(64, 64);
      context.rotate(frame * Math.PI / 6);
      context.drawImage(image, -64, -64);
      context.restore();
      await chrome.action.setIcon({ imageData: { 128: context.getImageData(0, 0, 128, 128) } });
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  } finally {
    try {
      image?.close();
      await chrome.action.setIcon({ path: { 16: 'icons/icon16.png', 48: 'icons/icon48.png', 128: 'icons/icon128.png' } });
    } finally {
      spinning = false;
    }
  }
}

function recordSnapshot(snapshot) {
  snapshotQueue = snapshotQueue.catch(console.error).then(async () => {
    const previous = (await chrome.storage.session.get('snapshot')).snapshot;
    if (snapshot === previous) return;
    await chrome.storage.session.set({ snapshot });
    if (previous !== undefined) spinIcon().catch(console.error);
  });
  return snapshotQueue;
}

function updateBadge({ count, snapshot }) {
  return Promise.all([
    recordSnapshot(snapshot),
    chrome.action.setBadgeText({ text: badgeText(count) }).catch(console.error),
  ]);
}

async function refreshBadge() {
  const version = ++refreshVersion;
  const devices = await chrome.sessions.getDevices();
  // A newer alarm or popup update supersedes this read.
  if (version === refreshVersion) await updateBadge(prepareSnapshot(devices));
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
  if (message.type === 'updateBadge') {
    refreshVersion++;
    updateBadge(message).catch(console.error);
  }
  if (message.type === 'restoreAll') {
    restoreAll(message.ids).then(respond, error => respond(error.message));
    return true;
  }
});
