/**
 * Monaco editor theme injector for LeetCode problem pages.
 */
const EDITOR_THEMES = {
  monokai: `
    .monaco-editor, .monaco-editor-background, .monaco-editor .margin { background-color: #272822 !important; }
    .monaco-editor .view-lines { background-color: transparent !important; }
  `,
  github: `
    .monaco-editor, .monaco-editor-background, .monaco-editor .margin { background-color: #0d1117 !important; }
    .monaco-editor .view-lines { background-color: transparent !important; }
  `,
};

function applyTheme(themeName) {
  let styleTag = document.getElementById('ai-mentor-theme');
  if (!styleTag) {
    styleTag = document.createElement('style');
    styleTag.id = 'ai-mentor-theme';
    document.head.appendChild(styleTag);
  }

  styleTag.innerHTML =
    themeName === 'default' || !EDITOR_THEMES[themeName]
      ? ''
      : EDITOR_THEMES[themeName];
}
