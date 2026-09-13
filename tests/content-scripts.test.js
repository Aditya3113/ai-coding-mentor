const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const CONSTANTS = require('../src/shared/constants');

function loadContentScripts() {
  const styleElement = { id: '', innerHTML: '' };
  let appended = false;
  let formatClicked = false;
  let listener = null;

  const context = {
    console,
    globalThis: null,
    ACM: { CONSTANTS },
    KeyboardEvent: function KeyboardEvent(type, init) {
      this.type = type;
      Object.assign(this, init);
    },
    document: {
      getElementById: (id) => (appended && id === 'ai-mentor-theme' ? styleElement : null),
      createElement: () => styleElement,
      head: {
        appendChild: () => {
          appended = true;
        },
      },
      querySelectorAll: (selector) => {
        if (selector === 'button') {
          return [
            {
              getAttribute: (attr) => (attr === 'aria-label' ? 'Format Code' : null),
              click: () => {
                formatClicked = true;
              },
            },
          ];
        }
        return [];
      },
      querySelector: () => null,
      activeElement: null,
    },
    getProblemContext: () => ({ platform: 'LeetCode', title: 'Two Sum', url: 'https://leetcode.com/problems/two-sum/', code: 'int x;' }),
    chrome: {
      runtime: {
        onMessage: {
          addListener: (fn) => {
            listener = fn;
          },
        },
      },
    },
  };
  context.globalThis = context;

  for (const file of ['themes.js', 'formatter.js', 'index.js']) {
    const code = fs.readFileSync(path.resolve(__dirname, '../src/content', file), 'utf8');
    vm.runInNewContext(code, context);
  }

  return {
    context,
    styleElement,
    getFormatClicked: () => formatClicked,
    getListener: () => listener,
  };
}

test('applyTheme injects and clears editor theme CSS', () => {
  const { context, styleElement } = loadContentScripts();

  context.applyTheme('monokai');
  assert.match(styleElement.innerHTML, /#272822/);

  context.applyTheme('github');
  assert.match(styleElement.innerHTML, /#0d1117/);

  context.applyTheme('default');
  assert.equal(styleElement.innerHTML, '');
});

test('content router dispatches GET_PROBLEM, APPLY_THEME, and FORMAT_CODE', () => {
  const { styleElement, getFormatClicked, getListener } = loadContentScripts();
  const listener = getListener();

  let problemResponse = null;
  listener({ action: CONSTANTS.ACTIONS.GET_PROBLEM }, {}, (res) => {
    problemResponse = res;
  });
  assert.equal(problemResponse.title, 'Two Sum');

  let themeResponse = null;
  listener({ action: CONSTANTS.ACTIONS.APPLY_THEME, theme: 'github' }, {}, (res) => {
    themeResponse = res;
  });
  assert.deepEqual(JSON.parse(JSON.stringify(themeResponse)), { success: true });
  assert.match(styleElement.innerHTML, /#0d1117/);

  let formatResponse = null;
  listener({ action: CONSTANTS.ACTIONS.FORMAT_CODE }, {}, (res) => {
    formatResponse = res;
  });
  assert.deepEqual(JSON.parse(JSON.stringify(formatResponse)), { success: true });
  assert.equal(getFormatClicked(), true);
});
