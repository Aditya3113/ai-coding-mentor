const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const CONFIG = require('../src/shared/config');
const CONSTANTS = require('../src/shared/constants');

function loadApiContext({ store = {}, globalUser = null, fetchMock = null } = {}) {
  const context = {
    console,
    globalThis: null,
    globalUser,
    globalIsPremium: false,
    companyPrepState: { style: { display: 'none' } },
    renderCompanyQuestions: () => {},
    fetch: fetchMock || (async () => ({ ok: false, status: 500 })),
    ACM: {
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
    },
  };
  context.globalThis = context;

  const code = fs.readFileSync(
    path.resolve(__dirname, '../src/sidepanel/api.js'),
    'utf8'
  );
  vm.runInNewContext(code, context);
  return { context, store };
}

test('getDatabase returns fresh cached data without calling network', async () => {
  let fetchCalled = false;
  const cachedDb = { 'Two Sum': { difficulty: 'Easy' } };
  const { context } = loadApiContext({
    store: {
      [CONSTANTS.STORAGE_KEYS.PROBLEM_DATABASE]: cachedDb,
      [CONSTANTS.STORAGE_KEYS.LAST_FETCH]: Date.now(),
    },
    fetchMock: async () => {
      fetchCalled = true;
      return { ok: true, json: async () => ({}) };
    },
  });

  const db = await context.getDatabase();
  assert.deepEqual(db, cachedDb);
  assert.equal(fetchCalled, false);
});

test('getDatabase fetches and caches with Bearer token when cache is stale', async () => {
  const authHeadersSeen = [];
  const remoteDb = { '3Sum': { difficulty: 'Medium' } };
  const { context, store } = loadApiContext({
    store: {},
    globalUser: { getIdToken: async () => 'firebase-jwt-123' },
    fetchMock: async (_url, opts) => {
      authHeadersSeen.push(opts.headers.Authorization);
      return { ok: true, json: async () => remoteDb };
    },
  });

  const db = await context.getDatabase();
  assert.deepEqual(db, remoteDb);
  assert.deepEqual(authHeadersSeen, ['Bearer firebase-jwt-123']);
  assert.deepEqual(store[CONSTANTS.STORAGE_KEYS.PROBLEM_DATABASE], remoteDb);
});

test('createOrder and verifyOrder send auth headers and throw on non-OK HTTP status', async () => {
  const requests = [];
  const { context } = loadApiContext({
    globalUser: { getIdToken: async () => 'jwt-abc' },
    fetchMock: async (url, opts) => {
      requests.push({ url, headers: opts.headers });
      return { ok: false, status: 401, json: async () => ({ error: 'Unauthorized' }) };
    },
  });

  await assert.rejects(
    () => context.createOrder('PROMO50', 'uid-1'),
    /Order creation failed \(401\)/
  );
  await assert.rejects(
    () => context.verifyOrder('ord_1'),
    /Order verification failed \(401\)/
  );

  assert.equal(requests[0].headers.Authorization, 'Bearer jwt-abc');
  assert.equal(requests[1].headers.Authorization, 'Bearer jwt-abc');
});

test('syncHistoricalLeetCodeData merges accepted titles without duplicates', async () => {
  const { context, store } = loadApiContext({
    store: { [CONSTANTS.STORAGE_KEYS.SOLVED_PROBLEMS]: ['Two Sum'] },
    fetchMock: async () => ({
      ok: true,
      json: async () => ({
        stat_status_pairs: [
          { status: 'ac', stat: { question__title: 'Two Sum' } },
          { status: 'ac', stat: { question__title: 'Valid Parentheses' } },
          { status: 'notac', stat: { question__title: 'Median of Two Sorted Arrays' } },
        ],
      }),
    }),
  });

  await context.syncHistoricalLeetCodeData();
  assert.deepEqual(Array.from(store[CONSTANTS.STORAGE_KEYS.SOLVED_PROBLEMS]), [
    'Two Sum',
    'Valid Parentheses',
  ]);
});
