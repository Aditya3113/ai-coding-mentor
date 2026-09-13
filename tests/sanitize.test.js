const test = require('node:test');
const assert = require('node:assert/strict');

const sanitize = require('../src/shared/sanitize');

test('escapeHtml neutralizes HTML and attribute injection characters', () => {
  assert.equal(
    sanitize.escapeHtml(`<img src=x onerror="alert('xss')"> & more`),
    '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt; &amp; more'
  );
  assert.equal(sanitize.escapeHtml(null), '');
  assert.equal(sanitize.escapeHtml(42), '42');
});

test('isSafeHttpUrl rejects javascript:, file:, and unallowed hosts', () => {
  assert.equal(sanitize.isSafeHttpUrl('javascript:alert(1)', ['leetcode.com']), false);
  assert.equal(sanitize.isSafeHttpUrl('file:///etc/passwd', ['leetcode.com']), false);
  assert.equal(sanitize.isSafeHttpUrl('https://evil.com/problems/two-sum/', ['leetcode.com']), false);
  assert.equal(sanitize.isSafeHttpUrl('https://leetcode.com/problems/two-sum/', ['leetcode.com']), true);
  assert.equal(sanitize.isSafeHttpUrl('https://www.leetcode.com/problems/two-sum/', ['leetcode.com', 'www.leetcode.com']), true);
});

test('buildProblemUrl uses safe explicit URL or generates slug fallback', () => {
  assert.equal(
    sanitize.buildProblemUrl('Two Sum', 'https://leetcode.com/problems/two-sum/'),
    'https://leetcode.com/problems/two-sum/'
  );
  assert.equal(
    sanitize.buildProblemUrl('Two Sum II - Input Array Is Sorted', 'javascript:alert(1)'),
    'https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/'
  );
});

test('extractProblemSlug extracts exact normalized slug', () => {
  assert.equal(
    sanitize.extractProblemSlug('https://leetcode.com/problems/two-sum/description/?envType=company'),
    'two-sum'
  );
  assert.equal(sanitize.extractProblemSlug('https://leetcode.com/contest/weekly-1/'), null);
});

test('sanitizeRepoPath blocks traversal and encodes valid nested paths', () => {
  assert.equal(sanitize.sanitizeRepoPath(''), null);
  assert.equal(sanitize.sanitizeRepoPath('../secrets.txt'), null);
  assert.equal(sanitize.sanitizeRepoPath('arrays/../two-sum.cpp'), null);
  assert.equal(sanitize.sanitizeRepoPath('/arrays/Two Sum.cpp/'), 'arrays/Two%20Sum.cpp');
});
