/**
 * GitHub REST API sync engine for pushing accepted LeetCode solutions.
 */
(function (root) {
  const GITHUB_API_BASE = 'https://api.github.com';

  function formatSolutionContent({ title, code, notes }) {
    const formattedNotes = notes ? `\n/*\nAuthor Notes:\n${notes}\n*/\n\n` : '\n\n';
    return `// Problem: ${title}${formattedNotes}${code}`;
  }

  function encodeBase64Utf8(content) {
    return btoa(unescape(encodeURIComponent(content)));
  }

  async function pushToGitHub({ title, code, filename, notes }) {
    const { CONFIG, CONSTANTS, storage, sanitize } = root.ACM;
    const { STORAGE_KEYS } = CONSTANTS;

    const stored = await storage.get([
      STORAGE_KEYS.GITHUB_TOKEN,
      STORAGE_KEYS.GITHUB_REPO,
    ]);
    const token = stored[STORAGE_KEYS.GITHUB_TOKEN];
    const repoName = (stored[STORAGE_KEYS.GITHUB_REPO] || CONFIG.DEFAULT_GITHUB_REPO).trim();

    if (!token) {
      return {
        success: false,
        error: 'GitHub token is missing. Please configure it in the extension settings.',
      };
    }

    const encodedFilePath = sanitize.sanitizeRepoPath(filename);
    if (!encodedFilePath) {
      return {
        success: false,
        error: 'Invalid filename. Please enter a valid file path without ".." segments.',
      };
    }

    if (!/^[A-Za-z0-9._-]+$/.test(repoName)) {
      return {
        success: false,
        error: 'Invalid target repository name. Check extension settings.',
      };
    }

    try {
      const authHeaders = { Authorization: `token ${token}` };

      const userRes = await fetch(`${GITHUB_API_BASE}/user`, { headers: authHeaders });
      if (!userRes.ok) {
        throw new Error('Invalid GitHub Token. Please check your settings.');
      }

      const userData = await userRes.json();
      const username = encodeURIComponent(userData.login);
      const contentUrl = `${GITHUB_API_BASE}/repos/${username}/${encodeURIComponent(
        repoName
      )}/contents/${encodedFilePath}`;

      const finalContent = formatSolutionContent({ title, code, notes });
      const base64Content = encodeBase64Utf8(finalContent);

      let sha = null;
      const existingRes = await fetch(contentUrl, { headers: authHeaders });
      if (existingRes.ok) {
        const fileData = await existingRes.json();
        sha = fileData.sha;
      }

      const body = {
        message: `Add solution for ${title}`,
        content: base64Content,
      };
      if (sha) body.sha = sha;

      const pushRes = await fetch(contentUrl, {
        method: 'PUT',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (pushRes.ok) {
        return { success: true };
      }

      const errorData = await pushRes.json();
      return {
        success: false,
        error: errorData.message || 'Failed to push to GitHub.',
      };
    } catch (error) {
      return { success: false, error: error.toString() };
    }
  }

  const githubSync = Object.freeze({
    formatSolutionContent,
    encodeBase64Utf8,
    pushToGitHub,
  });

  root.ACM = root.ACM || {};
  root.ACM.githubSync = githubSync;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = githubSync;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
