/**
 * Promise-based helpers over chrome.storage.local.
 */
(function (root) {
  function getStorage(keys) {
    return new Promise((resolve) => {
      chrome.storage.local.get(keys, (result) => resolve(result || {}));
    });
  }

  function setStorage(values) {
    return new Promise((resolve) => {
      chrome.storage.local.set(values, () => resolve());
    });
  }

  const storage = Object.freeze({ get: getStorage, set: setStorage });

  root.ACM = root.ACM || {};
  root.ACM.storage = storage;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = storage;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
