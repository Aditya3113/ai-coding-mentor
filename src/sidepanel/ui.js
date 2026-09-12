/**
 * UI renderers, formatters, and shared paywall flow for the side panel.
 */
const COMPANY_DISPLAY_NAMES = {
  amazon: 'Amazon',
  google: 'Google',
};

function formatName(str) {
  if (!str) return '';
  const lowerStr = str.toLowerCase();
  if (COMPANY_DISPLAY_NAMES[lowerStr]) {
    return COMPANY_DISPLAY_NAMES[lowerStr];
  }
  return str
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function updateTimerDisplay() {
  let minutes = parseInt(timerSecondsRemaining / 60, 10);
  let seconds = parseInt(timerSecondsRemaining % 60, 10);
  minutes = minutes < 10 ? '0' + minutes : minutes;
  seconds = seconds < 10 ? '0' + seconds : seconds;
  pressureTimer.textContent = minutes + ':' + seconds;
  pressureTimer.style.color = timerSecondsRemaining < 300 ? '#cb2431' : '#eff1f6';
}

function handleTimerTick() {
  if (timerSecondsRemaining <= 0) {
    clearInterval(timerInterval);
    pressureTimer.textContent = '00:00';
    isTimerRunning = false;
    if (timerToggleBtn) timerToggleBtn.textContent = 'Start';
    return;
  }
  timerSecondsRemaining--;
  updateTimerDisplay();
}

function resetToIdleState() {
  dashboardState.style.display = 'none';
  lockdownState.style.display = 'none';
  idleState.style.display = 'block';
  if (navTabsContainer) navTabsContainer.style.display = 'flex';
  headerTitle.textContent = 'Prep Dashboard';
  difficultyBadge.style.display = 'none';
  clearInterval(timerInterval);
  isTimerRunning = false;
  if (timerToggleBtn) timerToggleBtn.textContent = 'Start';
  pressureTimer.textContent = '00:00';
  pressureTimer.style.color = '#eff1f6';
}

function triggerLockdownState() {
  dashboardState.style.display = 'none';
  idleState.style.display = 'none';
  companyPrepState.style.display = 'none';
  lockdownState.style.display = 'block';
  if (navTabsContainer) navTabsContainer.style.display = 'none';
  headerTitle.textContent = 'Restricted Area';
  difficultyBadge.style.display = 'none';
  clearInterval(timerInterval);
  isTimerRunning = false;
  pressureTimer.textContent = '--:--';
  pressureTimer.style.color = '#8b949e';
}

/**
 * Shared checkout/verification widget used by both the locked company tags
 * and the Company Prep paywall overlay.
 */
function renderPaywallCard(parentEl, user, { heading, fullWidth = false, onUnlocked }) {
  const paymentContainer = document.createElement('div');
  if (fullWidth) {
    paymentContainer.className = 'paywall-wrapper-full';
  }
  paymentContainer.innerHTML = `
    <div class="paywall-card">
      ${heading ? `<div class="paywall-heading">${heading}</div>` : ''}
      <input type="text" class="paywall-promo-input" placeholder="PROMO CODE">
      <button class="paywall-action-btn">Proceed to Pay</button>
    </div>
  `;
  parentEl.appendChild(paymentContainer);

  const promoInput = paymentContainer.querySelector('.paywall-promo-input');
  const payActionBtn = paymentContainer.querySelector('.paywall-action-btn');
  let currentOrderId = null;

  payActionBtn.addEventListener('click', async (evt) => {
    evt.stopPropagation();

    if (payActionBtn.innerText === 'Verify Payment') {
      payActionBtn.innerText = 'Verifying...';
      try {
        const verification = await verifyOrder(currentOrderId);
        if (verification.success) {
          await window.upgradeUserToPremium(user.uid);
          setPremiumStatus(true);
          paymentContainer.remove();
          if (typeof onUnlocked === 'function') onUnlocked();
        } else {
          payActionBtn.innerText = 'Verify Payment';
          alert('Payment not completed yet.');
        }
      } catch (_err) {
        alert('Verification error.');
      }
      return;
    }

    payActionBtn.innerText = 'Connecting...';
    try {
      const apiData = await createOrder(promoInput.value.trim(), user.uid);
      if (apiData.error) {
        alert(apiData.error);
        payActionBtn.innerText = 'Proceed to Pay';
        return;
      }
      currentOrderId = apiData.order.id;
      chrome.tabs.create({ url: getPaymentUrl(currentOrderId, apiData.finalAmount) });
      payActionBtn.innerText = 'Verify Payment';
      promoInput.style.display = 'none';
    } catch (_error) {
      payActionBtn.innerText = 'Proceed to Pay';
    }
  });
}

function populateCompanyDropdown() {
  companySelect.innerHTML = '<option value="" disabled selected>Select a Company...</option>';
  const uniqueCompanies = new Set();
  globalDatabaseArray.forEach((problem) => {
    if (problem.companies) {
      problem.companies.forEach((company) => uniqueCompanies.add(company.toLowerCase()));
    }
  });
  Array.from(uniqueCompanies)
    .sort()
    .forEach((company) => {
      const option = document.createElement('option');
      option.value = company;
      option.textContent = formatName(company);
      companySelect.appendChild(option);
    });
}

function populateTopicDropdown() {
  const uniqueTopics = new Set();
  globalDatabaseArray.forEach((problem) => {
    if (problem.topics && Array.isArray(problem.topics)) {
      problem.topics.forEach((topic) => uniqueTopics.add(topic));
    }
  });
  topicSelect.innerHTML = '<option value="All">All Topics</option>';
  Array.from(uniqueTopics)
    .sort()
    .forEach((topic) => {
      const option = document.createElement('option');
      option.value = topic;
      option.textContent = topic;
      topicSelect.appendChild(option);
    });
}

async function renderCompanyQuestions() {
  if (!globalIsPremium) return;

  const { STORAGE_KEYS } = globalThis.ACM.CONSTANTS;
  const { storage } = globalThis.ACM;
  const selectedCompany = companySelect.value;
  const selectedTopic = topicSelect.value;
  const selectedSort = sortSelect.value;

  if (!selectedCompany) {
    questionList.innerHTML = '<p class="empty-hint">Select a company to view problems.</p>';
    return;
  }

  const getFreq = (problem, companyName) => {
    if (!problem.companyFrequencies) return 0;
    const matchedKey = Object.keys(problem.companyFrequencies).find(
      (key) => key.toLowerCase() === companyName.toLowerCase()
    );
    return matchedKey ? problem.companyFrequencies[matchedKey] : 0;
  };

  const stored = await storage.get([STORAGE_KEYS.SOLVED_PROBLEMS]);
  const solvedList = stored[STORAGE_KEYS.SOLVED_PROBLEMS] || [];

  let filtered = globalDatabaseArray.filter(
    (problem) =>
      problem.companies &&
      problem.companies.some((c) => c.toLowerCase() === selectedCompany.toLowerCase())
  );
  if (selectedTopic !== 'All') {
    filtered = filtered.filter((p) => p.topics && p.topics.includes(selectedTopic));
  }

  const diffWeight = { Easy: 1, Medium: 2, Hard: 3 };
  filtered.sort((a, b) => {
    if (selectedSort === 'freq-desc') {
      return getFreq(b, selectedCompany) - getFreq(a, selectedCompany);
    }
    return selectedSort === 'diff-asc'
      ? (diffWeight[a.difficulty] || 0) - (diffWeight[b.difficulty] || 0)
      : (diffWeight[b.difficulty] || 0) - (diffWeight[a.difficulty] || 0);
  });

  if (filtered.length === 0) {
    questionList.innerHTML = '<p class="empty-hint">No problems found for these filters.</p>';
    return;
  }

  const headerHtml = `
    <div class="question-grid-header">
      <div>ID</div><div>Problem Title</div><div class="align-right">Freq</div><div class="align-right">Diff</div>
    </div>
  `;

  const { escapeHtml, buildProblemUrl } = globalThis.ACM.sanitize;

  const rowsHtml = filtered
    .map((q, index) => {
      const color =
        q.difficulty === 'Hard'
          ? '#ff375f'
          : q.difficulty === 'Medium'
          ? '#ffc01e'
          : '#00b8a3';
      const problemUrl = buildProblemUrl(q.title, q.url);
      const safeTitle = escapeHtml(q.title);
      const safeId = escapeHtml(q.id || '-');
      const safeDifficulty = escapeHtml(q.difficulty || '');
      const rawFreq = getFreq(q, selectedCompany);
      const displayFreq = rawFreq > 0 ? `${rawFreq.toFixed(1)}%` : '-';
      const isSolved = solvedList.includes(q.title);
      const checkmark = isSolved
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="#2ea043" stroke-width="2.5" class="solved-check"><polyline points="20 6 9 17 4 12"></polyline></svg>`
        : '<div class="solved-spacer"></div>';
      const rowClass = index % 2 === 0 ? 'question-click-item' : 'question-click-item striped';

      return `
        <div class="${rowClass}" data-url="${escapeHtml(problemUrl)}">
          <div class="question-id-cell">${checkmark} <span>${safeId}</span></div>
          <div class="question-title-cell" title="${safeTitle}">${safeTitle}</div>
          <div class="question-freq-cell">${displayFreq}</div>
          <div class="question-diff-cell" style="color: ${color};">${safeDifficulty}</div>
        </div>`;
    })
    .join('');

  questionList.innerHTML = headerHtml + rowsHtml;
}

async function loadProblemData(title) {
  const db = await getDatabase();
  if (!db) {
    idleState.innerHTML = '<p class="small-muted">Error loading database.</p>';
    return;
  }
  const data = db[title];

  if (!data) {
    const { escapeHtml } = globalThis.ACM.sanitize;
    headerTitle.textContent = title;
    dashboardState.style.display = 'none';
    lockdownState.style.display = 'none';
    idleState.style.display = 'block';
    idleState.innerHTML = `<p class="small-muted">Tracking activated for <b>${escapeHtml(title)}</b>.<br><br>Data for this problem is not in the cloud database yet.</p>`;
    return;
  }

  idleState.style.display = 'none';
  lockdownState.style.display = 'none';
  if (navTabsContainer) navTabsContainer.style.display = 'flex';
  dashboardState.style.display = 'flex';
  headerTitle.textContent = title;

  if (data.difficulty) {
    difficultyBadge.textContent = data.difficulty;
    difficultyBadge.className = `difficulty-badge ${data.difficulty}`;
    difficultyBadge.style.display = 'inline-block';
  } else {
    difficultyBadge.style.display = 'none';
  }

  if (data.timeLimit) {
    if (timerInput) timerInput.value = Math.floor(data.timeLimit / 60);
    clearInterval(timerInterval);
    isTimerRunning = false;
    if (timerToggleBtn) timerToggleBtn.textContent = 'Start';
    timerSecondsRemaining = data.timeLimit;
    updateTimerDisplay();
  }

  const freeCompany =
    data.companies && data.companies[0] ? formatName(data.companies[0]) : 'Standard';
  const hiddenCount = data.companies ? data.companies.length - 1 : 0;
  const totalCount = data.companies ? data.companies.length : 0;

  if (globalIsPremium) {
    const { escapeHtml } = globalThis.ACM.sanitize;
    companyTags.innerHTML = data.companies
      .map((c) => `<div class="tag-free">${escapeHtml(formatName(c))}</div>`)
      .join('');
    return;
  }

  if (hiddenCount <= 0) {
    const { escapeHtml } = globalThis.ACM.sanitize;
    companyTags.innerHTML = `<div class="tag-free">${escapeHtml(freeCompany)}</div>`;
    return;
  }

  companyTags.innerHTML = `
    <div class="tag-locked" id="unlockCompaniesBtn" title="Sign in to unlock premium companies!">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
      +${totalCount}
    </div>
  `;

  document.getElementById('unlockCompaniesBtn').addEventListener('click', async (e) => {
    const btn = e.target.closest('.tag-locked');
    btn.innerHTML = 'Loading...';
    let user = globalUser;
    if (!user && typeof window.signInWithGoogle === 'function') {
      user = await window.signInWithGoogle();
      if (user) await initAuth(user);
    }

    if (!user) {
      btn.innerHTML = `+${totalCount}`;
      return;
    }

    btn.innerHTML = 'Checking access...';
    const isPremium = await window.checkUserPremium(user.uid);
    if (isPremium) {
      setPremiumStatus(true);
      companyTags.innerHTML = data.companies
        .map((c) => `<div class="tag-free">${formatName(c)}</div>`)
        .join('');
      return;
    }

    btn.style.display = 'none';
    renderPaywallCard(companyTags.parentElement, user, {
      heading: 'Premium Lifetime Unlock',
      fullWidth: true,
      onUnlocked: () => fetchContext(),
    });
  });
}
