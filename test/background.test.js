// Run: node test/background.test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const srcFile = (name) => fs.readFileSync(path.join(__dirname, '../src', name), 'utf8');

function event() {
  const listeners = [];
  return {
    addListener: (fn) => listeners.push(fn),
    fire: (...args) => Promise.all(listeners.map((fn) => fn(...args))),
  };
}

// Loads the real service worker against a fake chrome API.
function loadBackground(devices) {
  const state = {
    devices, reads: 0, restored: [], notifications: [], icons: [], storage: {},
    angles: [], closed: 0, errors: [],
  };
  const chrome = {
    alarms: {
      create: async (name, options) => { state.alarm = { name, ...options }; },
      onAlarm: event(),
    },
    notifications: { create: async options => state.notifications.push(options.message) },
    sessions: {
      getDevices: async () => { state.reads++; return state.devices; },
      restore: async id => {
        state.restored.push(id);
        if (id === 'expired') throw new Error('Session expired');
      },
    },
    action: {
      setBadgeText: async ({ text }) => { state.badge = text; },
      setBadgeBackgroundColor: async () => {},
      setIcon: async icon => { state.icons.push(icon); },
    },
    storage: { session: {
      get: async key => ({ [key]: state.storage[key] }),
      set: async values => Object.assign(state.storage, values),
    } },
    runtime: { onStartup: event(), onInstalled: event(), onMessage: event() },
  };
  const context = vm.createContext({
    chrome, console: { error: error => state.errors.push(error) },
    fetch: async () => ({ blob: async () => ({}) }),
    createImageBitmap: async () => ({ close() { state.closed++; } }),
    OffscreenCanvas: class {
      getContext() {
        return {
          clearRect() {}, save() {}, translate() {}, drawImage() {}, restore() {},
          rotate(angle) { state.angles.push(angle); },
          getImageData: () => ({}),
        };
      }
    },
    setTimeout: fn => { fn(); },
  });
  context.importScripts = (...names) => {
    for (const name of names) vm.runInContext(srcFile(name), context);
  };
  vm.runInContext(srcFile('background.js'), context);
  return { chrome, state };
}

const oneTab = [{ sessions: [{ tab: { sessionId: 't1' } }] }];

const tests = {
  'startup sets the badge from synced tabs': async () => {
    const { chrome, state } = loadBackground(oneTab);
    await chrome.runtime.onStartup.fire();
    assert.equal(state.badge, '1');
  },
  'install sets the badge from synced tabs': async () => {
    const { chrome, state } = loadBackground(oneTab);
    await chrome.runtime.onInstalled.fire();
    assert.equal(state.badge, '1');
  },
  'alarm clears a stale count without opening the popup': async () => {
    const { chrome, state } = loadBackground(oneTab);
    await chrome.runtime.onStartup.fire();
    assert.equal(state.alarm.periodInMinutes, 5);
    state.devices = [];
    await chrome.alarms.onAlarm.fire(state.alarm);
    assert.equal(state.badge, '');
  },
  'popup counts update the badge without another session read': async () => {
    const { chrome, state } = loadBackground([]);
    await chrome.runtime.onMessage.fire({ type: 'updateBadge', count: 7, snapshot: '[]' });
    assert.equal(state.badge, '7');
    assert.equal(state.reads, 0);
  },
  'changed synced tabs rotate the icon, unchanged tabs do not': async () => {
    const { chrome, state } = loadBackground(oneTab);
    await chrome.runtime.onStartup.fire();
    await chrome.alarms.onAlarm.fire(state.alarm);
    assert.equal(state.icons.length, 0);
    state.devices = [{ sessions: [{ tab: { sessionId: 't2' } }] }];
    await chrome.alarms.onAlarm.fire(state.alarm);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(state.icons.filter(icon => icon.imageData).length, 12);
    assert.deepEqual(state.angles.map(angle => Math.round(angle * 180 / Math.PI)),
      [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]);
    assert.ok(state.icons.at(-1).path);
    await chrome.alarms.onAlarm.fire(state.alarm);
    assert.equal(state.icons.filter(icon => icon.imageData).length, 12);
  },
  'popup changes also rotate the icon': async () => {
    const { chrome, state } = loadBackground(oneTab);
    await chrome.runtime.onStartup.fire();
    await chrome.runtime.onMessage.fire({ type: 'updateBadge', count: 0, snapshot: '[]' });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(state.icons.filter(icon => icon.imageData).length, 12);
    assert.equal(state.badge, '');
  },
  'a popup update wins over a delayed alarm read or badge write': async () => {
    for (const delay of ['read', 'badge']) {
      const { chrome, state } = loadBackground(oneTab);
      await chrome.runtime.onStartup.fire();
      let release;
      const pending = new Promise(resolve => { release = resolve; });
      if (delay === 'read') chrome.sessions.getDevices = () => pending;
      else {
        const write = chrome.action.setBadgeText;
        chrome.action.setBadgeText = () => {
          chrome.action.setBadgeText = write;
          return pending;
        };
      }
      const alarm = chrome.alarms.onAlarm.fire(state.alarm);
      await new Promise(resolve => setImmediate(resolve));
      await chrome.runtime.onMessage.fire({ type: 'updateBadge', count: 0, snapshot: '[]' });
      release(oneTab);
      await alarm;
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(state.storage.snapshot, '[]', delay);
      assert.equal(state.badge, '', delay);
    }
  },
  'a failed frame releases the bitmap, resets the icon and allows another spin': async () => {
    const { chrome, state } = loadBackground(oneTab);
    await chrome.runtime.onStartup.fire();
    const setIcon = chrome.action.setIcon;
    const failure = new Error('Frame rejected');
    chrome.action.setIcon = async icon => {
      if (icon.imageData && state.icons.length === 2) throw failure;
      await setIcon(icon);
    };
    state.devices = [];
    await chrome.alarms.onAlarm.fire(state.alarm);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(state.errors, [failure]);
    assert.equal(state.closed, 1);
    assert.ok(state.icons.at(-1).path);
    state.devices = oneTab;
    await chrome.alarms.onAlarm.fire(state.alarm);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(state.icons.slice(3).filter(icon => icon.imageData).length, 12);
    assert.ok(state.icons.at(-1).path);
    assert.equal(state.closed, 2);
  },
  'bulk restore attempts every target and reports only failures': async () => {
    const { chrome, state } = loadBackground([]);
    const restore = ids => new Promise(resolve => {
      chrome.runtime.onMessage.fire({ type: 'restoreAll', ids }, {}, resolve);
    });
    assert.equal(await restore(['w1']), '');
    assert.deepEqual(state.notifications, []);
    const message = await restore(['expired', 'w2']);
    assert.deepEqual(state.restored, ['w1', 'expired', 'w2']);
    assert.match(message, /1 of 2/);
    assert.deepEqual(state.notifications, [message]);
  },
};

(async () => {
  let failures = 0;
  for (const [name, fn] of Object.entries(tests)) {
    try {
      await fn();
      console.log('ok -', name);
    } catch (e) {
      failures++;
      console.error('FAIL -', name, '\n ', e.message);
    }
  }
  process.exit(failures ? 1 : 0);
})();
