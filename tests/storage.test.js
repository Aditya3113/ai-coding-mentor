const test = require('node:test');
const assert = require('node:assert/strict');

test('storage wrapper resolves get and set via chrome.storage.local', async () => {
  const backingStore = { existingKey: 'value1' };
  globalThis.chrome = {
    storage: {
      local: {
        get: (keys, cb) => {
          const out = {};
          for (const k of keys) {
            if (k in backingStore) out[k] = backingStore[k];
          }
          cb(out);
        },
        set: (values, cb) => {
          Object.assign(backingStore, values);
          cb();
        },
      },
    },
  };

  const storage = require('../src/shared/storage');
  const initial = await storage.get(['existingKey', 'missingKey']);
  assert.deepEqual(initial, { existingKey: 'value1' });

  await storage.set({ newKey: 42 });
  const updated = await storage.get(['newKey']);
  assert.deepEqual(updated, { newKey: 42 });
});
