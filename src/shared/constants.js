/**
 * Shared message actions, storage keys, and URL constants across extension contexts.
 */
(function (root) {
  const ACTIONS = Object.freeze({
    PROBLEM_SOLVED: 'PROBLEM_SOLVED',
    PUSH_TO_GITHUB: 'PUSH_TO_GITHUB',
    GET_PROBLEM: 'GET_PROBLEM',
    APPLY_THEME: 'APPLY_THEME',
    FORMAT_CODE: 'FORMAT_CODE',
    SPA_URL_CHANGED: 'SPA_URL_CHANGED',
  });

  const STORAGE_KEYS = Object.freeze({
    SOLVED_PROBLEMS: 'solvedProblems',
    GITHUB_TOKEN: 'githubToken',
    GITHUB_REPO: 'githubRepo',
    GITHUB_SYNC_ENABLED: 'githubSyncEnabled',
    PROBLEM_DATABASE: 'problemDatabase',
    LAST_FETCH: 'lastFetch',
  });

  const LEETCODE_URLS = Object.freeze({
    PROBLEM_PATH: 'leetcode.com/problems/',
    CONTEST_PATH: 'leetcode.com/contest/',
    ALGORITHMS_API: 'https://leetcode.com/api/problems/algorithms/',
  });

  const CONSTANTS = Object.freeze({
    ACTIONS,
    STORAGE_KEYS,
    LEETCODE_URLS,
  });

  root.ACM = root.ACM || {};
  root.ACM.CONSTANTS = CONSTANTS;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CONSTANTS;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
