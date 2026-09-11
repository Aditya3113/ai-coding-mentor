/**
 * Chrome MV3 service worker entry point.
 */
importScripts(
  '../shared/config.js',
  '../shared/constants.js',
  '../shared/storage.js',
  '../shared/sanitize.js',
  './github-sync.js'
);

const { ACTIONS, STORAGE_KEYS } = globalThis.ACM.CONSTANTS;
const { storage, githubSync } = globalThis.ACM;

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error) => console.error('Error setting panel behavior:', error));

async function recordSolvedProblem(title) {
  if (!title) return;
  const result = await storage.get([STORAGE_KEYS.SOLVED_PROBLEMS]);
  const solved = result[STORAGE_KEYS.SOLVED_PROBLEMS] || [];
  if (!solved.includes(title)) {
    solved.push(title);
    await storage.set({ [STORAGE_KEYS.SOLVED_PROBLEMS]: solved });
    console.log('AI Coding Mentor: Successfully synced solution for:', title);
  }
}

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.action === ACTIONS.PROBLEM_SOLVED) {
    recordSolvedProblem(request.title).catch((err) =>
      console.error('Failed to record solved problem:', err)
    );
    return false;
  }

  if (request.action === ACTIONS.PUSH_TO_GITHUB) {
    githubSync
      .pushToGitHub(request.payload)
      .then(sendResponse)
      .catch((err) => sendResponse({ success: false, error: err.toString() }));
    return true;
  }

  return false;
});
