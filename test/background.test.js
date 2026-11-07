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
  const state = { devices, badge: undefined };
  const chrome = {
    sessions: { getDevices: async () => state.devices },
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

const settle = () => new Promise((resolve) => setImmediate(resolve));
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
  'popup message still refreshes the badge': async () => {
    const { chrome, state } = loadBackground(oneTab);
    await chrome.runtime.onMessage.fire({ type: 'updateBadge' });
    await settle();
    assert.equal(state.badge, '1');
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
