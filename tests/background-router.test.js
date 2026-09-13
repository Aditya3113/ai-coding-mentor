const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const CONFIG = require('../src/shared/config');
const CONSTANTS = require('../src/shared/constants');

function loadBackgroundHarness() {
  const store = {};
  let messageListener = null;
  let pushCalls = [];

  const context = {
    console,
    globalThis: null,
    importScripts: () => {},
    chrome: {
      sidePanel: {
        setPanelBehavior: async () => {},
      },
      runtime: {
        onMessage: {
          addListener: (fn) => {
            messageListener = fn;
          },
        },
      },
    },
  };
  context.globalThis = context;
  context.ACM = {
    CONFIG,
    CONSTANTS,
    storage: {
      get: async (keys) => {
        const out = {};
        for (const k of keys) out[k] = store[k];
        return out;
      },
      set: async (values) => {
        Object.assign(store, values);
      },
    },
    githubSync: {
      pushToGitHub: async (payload) => {
        pushCalls.push(payload);
        return { success: true };
      },
    },
  };

  const swCode = fs.readFileSync(
    path.resolve(__dirname, '../src/background/index.js'),
    'utf8'
  );
  vm.runInNewContext(swCode, context);

  return { store, messageListener, pushCalls };
}

test('background listener deduplicates PROBLEM_SOLVED entries', async () => {
  const { store, messageListener } = loadBackgroundHarness();

  const keepOpen1 = messageListener(
    { action: CONSTANTS.ACTIONS.PROBLEM_SOLVED, title: 'Two Sum' },
    {},
    () => {}
  );
  assert.equal(keepOpen1, false);
  await new Promise((r) => setTimeout(r, 10));

  messageListener(
    { action: CONSTANTS.ACTIONS.PROBLEM_SOLVED, title: 'Two Sum' },
    {},
    () => {}
  );
  await new Promise((r) => setTimeout(r, 10));

  assert.deepEqual(Array.from(store[CONSTANTS.STORAGE_KEYS.SOLVED_PROBLEMS]), ['Two Sum']);
});

test('background listener handles PUSH_TO_GITHUB asynchronously', async () => {
  const { messageListener, pushCalls } = loadBackgroundHarness();

  const response = await new Promise((resolve) => {
    const keepOpen = messageListener(
      {
        action: CONSTANTS.ACTIONS.PUSH_TO_GITHUB,
        payload: { title: 'Two Sum', code: '{}', filename: 'Two-Sum.cpp', notes: '' },
      },
      {},
      resolve
    );
    assert.equal(keepOpen, true);
  });

  assert.deepEqual(response, { success: true });
  assert.equal(pushCalls.length, 1);
});

test('background listener returns false for unknown actions', () => {
  const { messageListener } = loadBackgroundHarness();
  const keepOpen = messageListener({ action: 'UNKNOWN_ACTION' }, {}, () => {});
  assert.equal(keepOpen, false);
});
