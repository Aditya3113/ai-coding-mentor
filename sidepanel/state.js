// --- GLOBAL STATE & DOM ELEMENTS ---
var globalUser = null;
var globalIsPremium = false;

// Single source of truth for premium status changes — keeps globalIsPremium
// and the header badge in sync no matter where premium status is updated.
function setPremiumStatus(isPremium) {
    globalIsPremium = isPremium;
    if (premiumBadge) premiumBadge.style.display = isPremium ? "inline-block" : "none";
}
var globalDatabaseArray = [];

var timerInterval = null;
var timerSecondsRemaining = 0;
var isTimerRunning = false;

// Header & Auth
const authProfileBtn = document.getElementById('authProfileBtn');
const premiumBadge = document.getElementById('premiumBadge');
const profileDropdown = document.getElementById('profileDropdown');
const dropdownEmail = document.getElementById('dropdownEmail');
const signOutBtn = document.getElementById('signOutBtn');

// Tabs & Containers
const tabActive = document.getElementById('tabActive');
const tabCompany = document.getElementById('tabCompany');
const navTabsContainer = document.querySelector('.nav-tabs');
const activeProblemContainer = document.getElementById('activeProblemContainer');
const companyPrepState = document.getElementById('companyPrepState');

// Active Problem States
const idleState = document.getElementById('idleState');
const lockdownState = document.getElementById('lockdownState');
const dashboardState = document.getElementById('dashboardState');
const headerTitle = document.getElementById('headerTitle');
const difficultyBadge = document.getElementById('difficultyBadge');

// Timer
const pressureTimer = document.getElementById('pressureTimer');
const timerInput = document.getElementById('timerInput');
const timerToggleBtn = document.getElementById('timerToggleBtn');
const timerResetBtn = document.getElementById('timerResetBtn');

// Company Prep
const companyTags = document.getElementById('companyTags');
const companySelect = document.getElementById('companySelect');
const topicSelect = document.getElementById('topicSelect');
const sortSelect = document.getElementById('sortSelect');
const questionList = document.getElementById('questionList');

// Utility Bar
const themeSelect = document.getElementById('themeSelect');
const btnFormatCode = document.getElementById('btnFormatCode');

// Settings UI
const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const ghTokenInput = document.getElementById('ghTokenInput');
const ghRepoInput = document.getElementById('ghRepoInput');
const githubSyncToggle = document.getElementById('githubSyncToggle');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const settingsSaveStatus = document.getElementById('settingsSaveStatus');