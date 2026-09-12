/**
 * Backend API client & LeetCode historical solved-problem sync.
 */
async function getDatabase() {
  const { API_BASE_URL, CACHE_TTL_MS } = globalThis.ACM.CONFIG;
  const { STORAGE_KEYS } = globalThis.ACM.CONSTANTS;
  const { storage } = globalThis.ACM;

  const cached = await storage.get([
    STORAGE_KEYS.PROBLEM_DATABASE,
    STORAGE_KEYS.LAST_FETCH,
  ]);
  const now = Date.now();

  if (
    cached[STORAGE_KEYS.PROBLEM_DATABASE] &&
    cached[STORAGE_KEYS.LAST_FETCH] &&
    now - cached[STORAGE_KEYS.LAST_FETCH] < CACHE_TTL_MS
  ) {
    return cached[STORAGE_KEYS.PROBLEM_DATABASE];
  }

  try {
    let idToken = '';
    if (globalUser && typeof globalUser.getIdToken === 'function') {
      idToken = await globalUser.getIdToken(true);
    }

    if (!idToken) {
      console.error('No auth token available for database fetch.');
      return cached[STORAGE_KEYS.PROBLEM_DATABASE] || null;
    }

    const response = await fetch(`${API_BASE_URL}/api/premium-database`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      console.error('Failed to fetch secure database:', response.status);
      return cached[STORAGE_KEYS.PROBLEM_DATABASE] || null;
    }

    const freshData = await response.json();
    await storage.set({
      [STORAGE_KEYS.PROBLEM_DATABASE]: freshData,
      [STORAGE_KEYS.LAST_FETCH]: now,
    });
    return freshData;
  } catch (error) {
    console.error('Failed to fetch database:', error);
    return cached[STORAGE_KEYS.PROBLEM_DATABASE] || null;
  }
}

async function syncHistoricalLeetCodeData() {
  const { STORAGE_KEYS, LEETCODE_URLS } = globalThis.ACM.CONSTANTS;
  const { storage } = globalThis.ACM;

  try {
    const response = await fetch(LEETCODE_URLS.ALGORITHMS_API);
    if (!response.ok) return;

    const data = await response.json();
    const solvedTitles = data.stat_status_pairs
      .filter((pair) => pair.status === 'ac')
      .map((pair) => pair.stat.question__title);

    if (solvedTitles.length === 0) return;

    const result = await storage.get([STORAGE_KEYS.SOLVED_PROBLEMS]);
    const existing = result[STORAGE_KEYS.SOLVED_PROBLEMS] || [];
    const merged = Array.from(new Set([...existing, ...solvedTitles]));

    await storage.set({ [STORAGE_KEYS.SOLVED_PROBLEMS]: merged });
    console.log(`AI Coding Mentor: Synced ${merged.length} historical problems.`);

    if (companyPrepState.style.display === 'block' && globalIsPremium) {
      renderCompanyQuestions();
    }
  } catch (_err) {
    console.log('Could not sync historical data. Ensure you are logged into LeetCode.');
  }
}

async function getAuthHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (globalUser && typeof globalUser.getIdToken === 'function') {
    const idToken = await globalUser.getIdToken(true);
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
  }
  return headers;
}

async function createOrder(promoCode, uid) {
  const { API_BASE_URL } = globalThis.ACM.CONFIG;
  const response = await fetch(`${API_BASE_URL}/create-order`, {
    method: 'POST',
    headers: await getAuthHeaders(),
    body: JSON.stringify({ promo_code: promoCode, uid }),
  });
  if (!response.ok) {
    throw new Error(`Order creation failed (${response.status})`);
  }
  return response.json();
}

async function verifyOrder(orderId) {
  const { API_BASE_URL } = globalThis.ACM.CONFIG;
  const response = await fetch(`${API_BASE_URL}/verify-order`, {
    method: 'POST',
    headers: await getAuthHeaders(),
    body: JSON.stringify({ order_id: orderId }),
  });
  if (!response.ok) {
    throw new Error(`Order verification failed (${response.status})`);
  }
  return response.json();
}

function getPaymentUrl(orderId, amount) {
  const { API_BASE_URL } = globalThis.ACM.CONFIG;
  return `${API_BASE_URL}/pay?order_id=${orderId}&amount=${amount}`;
}
