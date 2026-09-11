/**
 * Triggers LeetCode's built-in code formatting action or Monaco shortcut fallback.
 */
function handleFormatting() {
  const buttons = Array.from(document.querySelectorAll('button'));
  const formatBtn = buttons.find((button) => {
    const aria = (button.getAttribute('aria-label') || '').toLowerCase();
    const tooltip = (button.getAttribute('data-tooltip-content') || '').toLowerCase();
    const tooltipId = (button.getAttribute('data-tooltip-id') || '').toLowerCase();
    return aria.includes('format') || tooltip.includes('format') || tooltipId.includes('format');
  });

  if (formatBtn) {
    formatBtn.click();
    return;
  }

  const editorDiv = document.querySelector('.monaco-editor') || document.activeElement;
  if (editorDiv) {
    editorDiv.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'f',
        code: 'KeyF',
        keyCode: 70,
        shiftKey: true,
        altKey: true,
        bubbles: true,
      })
    );
  }
}
