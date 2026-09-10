/**
 * Central runtime configuration for AI Coding Mentor.
 * Update API_BASE_URL when deploying the backend outside local development.
 */
(function (root) {
  const CONFIG = Object.freeze({
    API_BASE_URL: 'http://localhost:3000',
    DEFAULT_GITHUB_REPO: 'LeetCode-Solutions',
    CACHE_TTL_MS: 24 * 60 * 60 * 1000,
    SUBMISSION_TIMEOUT_MS: 30 * 1000,
    FIREBASE: Object.freeze({
      apiKey: 'AIzaSyA3mKrobUuLuc3zoZK7qe04I7-v_H9K8og',
      authDomain: 'ai-coding-mentor.firebaseapp.com',
      projectId: 'ai-coding-mentor',
      storageBucket: 'ai-coding-mentor.firebasestorage.app',
      messagingSenderId: '271823308691',
      appId: '1:271823308691:web:929162594fa447eb908a66',
    }),
    GOOGLE_CLIENT_ID:
      '271823308691-qf5judnop1o1r4lk2agv0343tvuda8jt.apps.googleusercontent.com',
  });

  root.ACM = root.ACM || {};
  root.ACM.CONFIG = CONFIG;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CONFIG;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
