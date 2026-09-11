/**
 * Input sanitization, HTML escaping, and URL/path validation helpers.
 */
(function (root) {
  const HTML_ESCAPE_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
  }

  function isSafeHttpUrl(rawUrl, allowedHosts = []) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return false;
      }
      if (allowedHosts.length > 0 && !allowedHosts.includes(parsed.hostname)) {
        return false;
      }
      return true;
    } catch (_err) {
      return false;
    }
  }

  function buildProblemUrl(title, explicitUrl) {
    if (explicitUrl && isSafeHttpUrl(explicitUrl, ['leetcode.com', 'www.leetcode.com'])) {
      return explicitUrl;
    }
    const slug = String(title || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return `https://leetcode.com/problems/${slug}/`;
  }

  function extractProblemSlug(rawUrl) {
    if (!rawUrl) return null;
    const match = String(rawUrl).match(/leetcode\.com\/problems\/([^/?#]+)/i);
    return match ? match[1].toLowerCase() : null;
  }

  function sanitizeRepoPath(filename) {
    const trimmed = String(filename || '').trim().replace(/^\/+|\/+$/g, '');
    if (!trimmed) return null;
    const segments = trimmed.split('/').filter(Boolean);
    if (segments.length === 0 || segments.some((seg) => seg === '.' || seg === '..')) {
      return null;
    }
    return segments.map((seg) => encodeURIComponent(seg)).join('/');
  }

  const sanitize = Object.freeze({
    escapeHtml,
    isSafeHttpUrl,
    buildProblemUrl,
    extractProblemSlug,
    sanitizeRepoPath,
  });

  root.ACM = root.ACM || {};
  root.ACM.sanitize = sanitize;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = sanitize;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
