/**
 * Side panel entry point: auth bootstrap, tab navigation, timer, and settings modal.
 */
const { ACTIONS, STORAGE_KEYS, LEETCODE_URLS } = globalThis.ACM.CONSTANTS;
const { DEFAULT_GITHUB_REPO } = globalThis.ACM.CONFIG;
const { storage } = globalThis.ACM;

async function initAuth(providedUser = undefined) {
  if (providedUser !== undefined) {
    globalUser = providedUser;
  } else if (typeof window.getCurrentUser === 'function') {
    globalUser = await window.getCurrentUser();
  }

  if (globalUser) {
    authProfileBtn.style.background = '#2ea043';
    authProfileBtn.style.color = '#fff';
    authProfileBtn.innerHTML = globalUser.email
      ? globalUser.email.charAt(0).toUpperCase()
      : 'U';
    dropdownEmail.textContent = globalUser.email || 'Premium User';
    setPremiumStatus(await window.checkUserPremium(globalUser.uid));
    fetchContext();
  } else {
    authProfileBtn.style.background = '#30363d';
    authProfileBtn.style.color = '#8b949e';
    authProfileBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>';
    if (profileDropdown) profileDropdown.style.display = 'none';
    setPremiumStatus(false);
  }
}

if (authProfileBtn) {
  authProfileBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (globalUser) {
      profileDropdown.style.display =
        profileDropdown.style.display === 'block' ? 'none' : 'block';
    } else {
      authProfileBtn.innerHTML = '...';
      try {
        const newUser = await window.signInWithGoogle();
        await initAuth(newUser || null);
      } catch (_err) {
        await initAuth(null);
      }
    }
  });
}

document.addEventListener('click', (e) => {
  if (profileDropdown && profileDropdown.style.display === 'block') {
    if (!e.target.closest('#profileContainer')) {
      profileDropdown.style.display = 'none';
    }
  }
  const header = e.target.closest('.accordion-header');
  if (header) header.parentElement.classList.toggle('active');
});

if (signOutBtn) {
  signOutBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to sign out?')) {
      signOutBtn.innerText = 'Signing out...';
      await window.signOut();
      globalUser = null;
      setPremiumStatus(false);
      profileDropdown.style.display = 'none';
      signOutBtn.innerText = 'Sign Out';
      fetchContext();
    }
  });
}

const SIDEPANEL_THEMES = {
  monokai: { bg: '#272822', inset: '#1e1f1c', border: '#3e3d32' },
  github: { bg: '#0d1117', inset: '#010409', border: '#30363d' },
  default: { bg: '#1a1a1a', inset: '#262626', border: '#3e3e42' },
};

if (themeSelect) {
  themeSelect.addEventListener('change', (e) => {
    const theme = e.target.value;
    const palette = SIDEPANEL_THEMES[theme] || SIDEPANEL_THEMES.default;
    const root = document.documentElement;
    root.style.setProperty('--bg', palette.bg);
    root.style.setProperty('--panel-bg', palette.bg);
    root.style.setProperty('--inset-bg', palette.inset);
    root.style.setProperty('--border', palette.border);

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].url && tabs[0].url.includes(LEETCODE_URLS.PROBLEM_PATH)) {
        chrome.tabs.sendMessage(tabs[0].id, { action: ACTIONS.APPLY_THEME, theme });
      }
    });
  });
}

if (btnFormatCode) {
  btnFormatCode.addEventListener('click', () => {
    btnFormatCode.innerHTML = 'Formatting...';
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].url && tabs[0].url.includes(LEETCODE_URLS.PROBLEM_PATH)) {
        chrome.tabs.sendMessage(tabs[0].id, { action: ACTIONS.FORMAT_CODE }, () => {
          setTimeout(() => {
            btnFormatCode.innerHTML =
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="format-icon"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg> Format Code';
          }, 800);
        });
      }
    });
  });
}

if (timerToggleBtn) {
  timerToggleBtn.addEventListener('click', () => {
    if (isTimerRunning) {
      clearInterval(timerInterval);
      isTimerRunning = false;
      timerToggleBtn.textContent = 'Start';
    } else {
      if (timerSecondsRemaining <= 0 && timerInput) {
        timerSecondsRemaining = (parseInt(timerInput.value, 10) || 0) * 60;
      }
      if (timerSecondsRemaining > 0) {
        clearInterval(timerInterval);
        timerInterval = setInterval(handleTimerTick, 1000);
        isTimerRunning = true;
        timerToggleBtn.textContent = 'Pause';
        updateTimerDisplay();
      }
    }
  });
}

if (timerResetBtn) {
  timerResetBtn.addEventListener('click', () => {
    clearInterval(timerInterval);
    isTimerRunning = false;
    timerToggleBtn.textContent = 'Start';
    timerSecondsRemaining = (parseInt(timerInput.value, 10) || 0) * 60;
    updateTimerDisplay();
  });
}

tabActive.addEventListener('click', () => {
  tabActive.classList.add('is-active');
  tabCompany.classList.remove('is-active');
  activeProblemContainer.style.display = 'block';
  companyPrepState.style.display = 'none';
});

function renderCompanyPaywallPreview() {
  const dummyRow = (id, title, freq, diff, diffColor) => `
    <div class="question-click-item dummy-row">
      <div class="question-id-cell">${id}</div>
      <div class="question-title-cell">${title}</div>
      <div class="question-freq-cell">${freq}</div>
      <div class="question-diff-cell" style="color: ${diffColor};">${diff}</div>
    </div>`;

  const dummyRows = [
    dummyRow(1, 'Two Sum', '48.2%', 'Easy', '#00b8a3'),
    dummyRow(2, 'Add Two Numbers', '31.5%', 'Medium', '#ffc01e'),
    dummyRow(3, 'Longest Substring', '27.8%', 'Medium', '#ffc01e'),
    dummyRow(4, 'Median of Arrays', '19.4%', 'Hard', '#ff375f'),
    dummyRow(5, 'Merge Intervals', '22.1%', 'Medium', '#ffc01e'),
    dummyRow(6, 'Word Search', '15.6%', 'Hard', '#ff375f'),
  ].join('');

  questionList.innerHTML = `
    <div class="paywall-preview-shell">
      <div class="paywall-preview-blur">${dummyRows}</div>
      <div class="paywall-overlay">
        <div class="paywall-modal-card">
          <h3>Premium Feature</h3>
          <p>Unlock Company Prep to access targeted problem lists.</p>
          <button id="prepUpgradeBtn" class="btn-upgrade">Unlock Premium</button>
        </div>
      </div>
    </div>`;

  document.getElementById('prepUpgradeBtn').addEventListener('click', async (e) => {
    const btn = e.target;
    btn.innerHTML = 'Loading...';
    let user = globalUser;
    if (!user && typeof window.signInWithGoogle === 'function') {
      user = await window.signInWithGoogle();
      if (user) await initAuth(user);
    }

    if (!user) {
      btn.innerHTML = 'Unlock Premium';
      return;
    }

    btn.innerHTML = 'Checking access...';
    const isPremium = await window.checkUserPremium(user.uid);
    if (isPremium) {
      setPremiumStatus(true);
      tabCompany.click();
      return;
    }

    btn.style.display = 'none';
    renderPaywallCard(btn.parentElement, user, {
      onUnlocked: () => tabCompany.click(),
    });
  });
}

tabCompany.addEventListener('click', async () => {
  tabCompany.classList.add('is-active');
  tabActive.classList.remove('is-active');
  activeProblemContainer.style.display = 'none';
  companyPrepState.style.display = 'block';

  if (!globalIsPremium) {
    companySelect.disabled = true;
    topicSelect.disabled = true;
    sortSelect.disabled = true;
    renderCompanyPaywallPreview();
    return;
  }

  companySelect.disabled = false;
  topicSelect.disabled = false;
  sortSelect.disabled = false;

  if (globalDatabaseArray.length === 0) {
    const db = await getDatabase();
    if (db) {
      globalDatabaseArray = Object.keys(db).map((key) => ({ title: key, ...db[key] }));
      populateCompanyDropdown();
      populateTopicDropdown();
      questionList.innerHTML = '<p class="empty-hint">Select a company to view problems.</p>';
    }
  } else if (!companySelect.value) {
    questionList.innerHTML = '<p class="empty-hint">Select a company to view problems.</p>';
  }
});

questionList.addEventListener('click', (e) => {
  const { isSafeHttpUrl } = globalThis.ACM.sanitize;
  const clickedItem = e.target.closest('.question-click-item');
  if (
    clickedItem &&
    clickedItem.dataset.url &&
    isSafeHttpUrl(clickedItem.dataset.url, ['leetcode.com', 'www.leetcode.com'])
  ) {
    chrome.tabs.create({ active: true, url: clickedItem.dataset.url });
  }
});

companySelect.addEventListener('change', renderCompanyQuestions);
topicSelect.addEventListener('change', renderCompanyQuestions);
sortSelect.addEventListener('change', renderCompanyQuestions);

function processTab(activeTab) {
  const { extractProblemSlug, buildProblemUrl } = globalThis.ACM.sanitize;
  if (activeTab && activeTab.url && activeTab.url.includes(LEETCODE_URLS.CONTEST_PATH)) {
    triggerLockdownState();
    return;
  }
  if (!activeTab || !activeTab.id || !activeTab.url || !activeTab.url.includes(LEETCODE_URLS.PROBLEM_PATH)) {
    resetToIdleState();
    return;
  }

  const slug = extractProblemSlug(activeTab.url);

  chrome.tabs.sendMessage(activeTab.id, { action: ACTIONS.GET_PROBLEM }, async (response) => {
    if (chrome.runtime.lastError || !response || !response.title) {
      if (slug) {
        const db = await getDatabase();
        if (db) {
          const matchedTitle = Object.keys(db).find((key) => {
            const url = buildProblemUrl(key, db[key].url);
            return extractProblemSlug(url) === slug;
          });
          if (matchedTitle) {
            loadProblemData(matchedTitle);
            return;
          }
        }
      }
      resetToIdleState();
      return;
    }
    loadProblemData(response.title);
  });
}

function fetchContext() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0]) {
      chrome.tabs.query({ active: true, lastFocusedWindow: true }, (fallbackTabs) => {
        if (fallbackTabs[0]) processTab(fallbackTabs[0]);
      });
    } else {
      processTab(tabs[0]);
    }
  });
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.action === ACTIONS.SPA_URL_CHANGED) {
    setTimeout(fetchContext, 1000);
  }
});
chrome.tabs.onActivated.addListener(fetchContext);
chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.active) fetchContext();
});

// --- SETTINGS MODAL ---
if (settingsBtn) {
  settingsBtn.addEventListener('click', async () => {
    const result = await storage.get([
      STORAGE_KEYS.GITHUB_TOKEN,
      STORAGE_KEYS.GITHUB_REPO,
      STORAGE_KEYS.GITHUB_SYNC_ENABLED,
    ]);
    if (result[STORAGE_KEYS.GITHUB_TOKEN]) {
      ghTokenInput.value = result[STORAGE_KEYS.GITHUB_TOKEN];
    }
    if (result[STORAGE_KEYS.GITHUB_REPO]) {
      ghRepoInput.value = result[STORAGE_KEYS.GITHUB_REPO];
    }
    githubSyncToggle.checked = result[STORAGE_KEYS.GITHUB_SYNC_ENABLED] !== false;
    settingsModal.style.display = 'flex';
  });
}

if (closeSettingsBtn) {
  closeSettingsBtn.addEventListener('click', () => {
    settingsModal.style.display = 'none';
    settingsSaveStatus.style.display = 'none';
  });
}

if (saveSettingsBtn) {
  saveSettingsBtn.addEventListener('click', async () => {
    const token = ghTokenInput.value.trim();
    const repo = ghRepoInput.value.trim() || DEFAULT_GITHUB_REPO;
    const syncEnabled = githubSyncToggle.checked;

    saveSettingsBtn.innerText = 'Saving...';
    await storage.set({
      [STORAGE_KEYS.GITHUB_TOKEN]: token,
      [STORAGE_KEYS.GITHUB_REPO]: repo,
      [STORAGE_KEYS.GITHUB_SYNC_ENABLED]: syncEnabled,
    });

    settingsSaveStatus.style.display = 'block';
    saveSettingsBtn.innerText = 'Save Configuration';

    setTimeout(() => {
      settingsSaveStatus.style.display = 'none';
      settingsModal.style.display = 'none';
    }, 1200);
  });
}

initAuth();
syncHistoricalLeetCodeData();
