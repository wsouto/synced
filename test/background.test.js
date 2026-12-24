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
  const state = { devices, reads: 0, restored: [], notifications: [] };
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
    },
    runtime: { onStartup: event(), onInstalled: event(), onMessage: event() },
  };
  const context = vm.createContext({ chrome });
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
    await chrome.runtime.onMessage.fire({ type: 'updateBadge', count: 7 });
    assert.equal(state.badge, '7');
    assert.equal(state.reads, 0);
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
