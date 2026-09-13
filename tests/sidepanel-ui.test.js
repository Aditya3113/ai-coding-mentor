const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const CONSTANTS = require('../src/shared/constants');
const sanitize = require('../src/shared/sanitize');

function makeEl() {
  return { style: {}, textContent: '', innerHTML: '', value: '', className: '' };
}

function loadUiHarness() {
  const elements = {
    pressureTimer: makeEl(),
    timerToggleBtn: makeEl(),
    dashboardState: makeEl(),
    lockdownState: makeEl(),
    idleState: makeEl(),
    navTabsContainer: makeEl(),
    headerTitle: makeEl(),
    difficultyBadge: makeEl(),
    companyPrepState: makeEl(),
    companySelect: makeEl(),
    topicSelect: makeEl(),
    sortSelect: makeEl(),
    questionList: makeEl(),
    companyTags: makeEl(),
    timerInput: makeEl(),
  };

  const context = {
    console,
    globalThis: null,
    ACM: { CONSTANTS, sanitize, storage: { get: async () => ({}) } },
    globalUser: null,
    globalIsPremium: false,
    globalDatabaseArray: [],
    timerInterval: null,
    timerSecondsRemaining: 0,
    isTimerRunning: false,
    clearInterval: () => {},
    ...elements,
  };
  context.globalThis = context;

  const code = fs.readFileSync(path.resolve(__dirname, '../src/sidepanel/ui.js'), 'utf8');
  vm.runInNewContext(code, context);
  return { context, elements };
}

test('formatName applies special casing and title-cases unknown companies', () => {
  const { context } = loadUiHarness();
  assert.equal(context.formatName('google'), 'Google');
  assert.equal(context.formatName('AMAZON'), 'Amazon');
  assert.equal(context.formatName('goldman sachs'), 'Goldman Sachs');
  assert.equal(context.formatName(''), '');
});

test('timer display formats mm:ss and flags under 5 minutes in red', () => {
  const { context, elements } = loadUiHarness();

  context.timerSecondsRemaining = 600;
  context.updateTimerDisplay();
  assert.equal(elements.pressureTimer.textContent, '10:00');
  assert.equal(elements.pressureTimer.style.color, '#eff1f6');

  context.timerSecondsRemaining = 65;
  context.updateTimerDisplay();
  assert.equal(elements.pressureTimer.textContent, '01:05');
  assert.equal(elements.pressureTimer.style.color, '#cb2431');
});

test('resetToIdleState and triggerLockdownState toggle expected UI views', () => {
  const { context, elements } = loadUiHarness();

  context.triggerLockdownState();
  assert.equal(elements.lockdownState.style.display, 'block');
  assert.equal(elements.navTabsContainer.style.display, 'none');
  assert.equal(elements.headerTitle.textContent, 'Restricted Area');
  assert.equal(elements.pressureTimer.textContent, '--:--');

  context.resetToIdleState();
  assert.equal(elements.idleState.style.display, 'block');
  assert.equal(elements.lockdownState.style.display, 'none');
  assert.equal(elements.navTabsContainer.style.display, 'flex');
  assert.equal(elements.headerTitle.textContent, 'Prep Dashboard');
  assert.equal(elements.pressureTimer.textContent, '00:00');
});
