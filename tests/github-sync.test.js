const test = require('node:test');
const assert = require('node:assert/strict');

const CONFIG = require('../src/shared/config');
const CONSTANTS = require('../src/shared/constants');
const sanitize = require('../src/shared/sanitize');

function loadSyncModule(storedValues = {}) {
  globalThis.ACM = {
    CONFIG,
    CONSTANTS,
    sanitize,
    storage: {
      get: async () => storedValues,
    },
  };
  return require('../src/background/github-sync');
}

test('formatSolutionContent builds header and optional notes block', () => {
  const githubSync = loadSyncModule();

  const withNotes = githubSync.formatSolutionContent({
    title: 'Two Sum',
    code: 'class Solution {};',
    notes: 'O(n) hash map',
  });
  assert.equal(
    withNotes,
    '// Problem: Two Sum\n/*\nAuthor Notes:\nO(n) hash map\n*/\n\nclass Solution {};'
  );

  const withoutNotes = githubSync.formatSolutionContent({
    title: 'Two Sum',
    code: 'class Solution {};',
    notes: '',
  });
  assert.equal(withoutNotes, '// Problem: Two Sum\n\nclass Solution {};');
});

test('encodeBase64Utf8 handles Unicode characters cleanly', () => {
  const githubSync = loadSyncModule();
  const encoded = githubSync.encodeBase64Utf8('// O(n) — Two Sum ✓');
  const decoded = Buffer.from(encoded, 'base64').toString('utf8');
  assert.equal(decoded, '// O(n) — Two Sum ✓');
});

test('pushToGitHub returns descriptive error when token is missing', async () => {
  const githubSync = loadSyncModule({});
  const res = await githubSync.pushToGitHub({
    title: 'Two Sum',
    code: 'int main() {}',
    filename: 'Two-Sum.cpp',
    notes: '',
  });

  assert.equal(res.success, false);
  assert.match(res.error, /token is missing/i);
});

test('pushToGitHub rejects path traversal filenames and invalid repo names', async () => {
  const githubSync = loadSyncModule({
    [CONSTANTS.STORAGE_KEYS.GITHUB_TOKEN]: 'ghp_test',
    [CONSTANTS.STORAGE_KEYS.GITHUB_REPO]: 'LeetCode-Solutions',
  });

  const badPath = await githubSync.pushToGitHub({
    title: 'Two Sum',
    code: 'int main() {}',
    filename: '../../etc/passwd',
    notes: '',
  });
  assert.equal(badPath.success, false);
  assert.match(badPath.error, /invalid filename/i);

  const badRepoSync = loadSyncModule({
    [CONSTANTS.STORAGE_KEYS.GITHUB_TOKEN]: 'ghp_test',
    [CONSTANTS.STORAGE_KEYS.GITHUB_REPO]: 'other-user/hijack',
  });
  const badRepo = await badRepoSync.pushToGitHub({
    title: 'Two Sum',
    code: 'int main() {}',
    filename: 'Two-Sum.cpp',
    notes: '',
  });
  assert.equal(badRepo.success, false);
  assert.match(badRepo.error, /invalid target repository/i);
});

test('pushToGitHub creates new file without sha when file does not exist', async () => {
  const calls = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url, method: options.method || 'GET', body: options.body });
    if (url.endsWith('/user')) {
      return { ok: true, json: async () => ({ login: 'octocat' }) };
    }
    if (!options.method || options.method === 'GET') {
      return { ok: false, status: 404, json: async () => ({ message: 'Not Found' }) };
    }
    return { ok: true, json: async () => ({ content: {} }) };
  };

  try {
    const githubSync = loadSyncModule({
      [CONSTANTS.STORAGE_KEYS.GITHUB_TOKEN]: 'ghp_test',
    });

    const res = await githubSync.pushToGitHub({
      title: 'Two Sum',
      code: 'return {};',
      filename: 'Arrays/Two Sum.cpp',
      notes: '',
    });

    assert.deepEqual(res, { success: true });
    assert.equal(
      calls[2].url,
      'https://api.github.com/repos/octocat/LeetCode-Solutions/contents/Arrays/Two%20Sum.cpp'
    );
    const parsedBody = JSON.parse(calls[2].body);
    assert.equal(parsedBody.sha, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('pushToGitHub updates existing file with sha via GitHub REST API', async () => {
  const calls = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url, method: options.method || 'GET', body: options.body });
    if (url.endsWith('/user')) {
      return { ok: true, json: async () => ({ login: 'octocat' }) };
    }
    if (!options.method || options.method === 'GET') {
      return { ok: true, json: async () => ({ sha: 'abc123' }) };
    }
    return { ok: true, json: async () => ({ content: {} }) };
  };

  try {
    const githubSync = loadSyncModule({
      [CONSTANTS.STORAGE_KEYS.GITHUB_TOKEN]: 'ghp_test',
      [CONSTANTS.STORAGE_KEYS.GITHUB_REPO]: 'My-LC',
    });

    const res = await githubSync.pushToGitHub({
      title: 'Two Sum',
      code: 'return {};',
      filename: 'Two-Sum.cpp',
      notes: 'O(n)',
    });

    assert.deepEqual(res, { success: true });
    assert.equal(calls.length, 3);
    assert.equal(calls[2].method, 'PUT');
    const parsedBody = JSON.parse(calls[2].body);
    assert.equal(parsedBody.sha, 'abc123');
    assert.equal(parsedBody.message, 'Add solution for Two Sum');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
