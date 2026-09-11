/**
 * Content script message router for LeetCode problem pages.
 */
(function () {
  const { ACTIONS } = globalThis.ACM.CONSTANTS;

  chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
    if (request.action === ACTIONS.GET_PROBLEM) {
      sendResponse(getProblemContext());
    } else if (request.action === ACTIONS.APPLY_THEME) {
      applyTheme(request.theme);
      sendResponse({ success: true });
    } else if (request.action === ACTIONS.FORMAT_CODE) {
      handleFormatting();
      sendResponse({ success: true });
    }
    return true;
  });
})();
