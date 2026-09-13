const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function loadManifest() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
}

test('manifest.json uses MV3 and references existing files', () => {
  const manifest = loadManifest();
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.name);

  assert.ok(fs.existsSync(path.join(ROOT, manifest.side_panel.default_path)));
  assert.ok(fs.existsSync(path.join(ROOT, manifest.background.service_worker)));

  for (const scriptGroup of manifest.content_scripts) {
    for (const jsPath of scriptGroup.js) {
      assert.ok(fs.existsSync(path.join(ROOT, jsPath)), `Missing content script: ${jsPath}`);
    }
  }
});

test('sidepanel.html script and stylesheet references exist on disk', () => {
  const manifest = loadManifest();
  const htmlPath = path.join(ROOT, manifest.side_panel.default_path);
  const htmlDir = path.dirname(htmlPath);
  const html = fs.readFileSync(htmlPath, 'utf8');

  const refs = [
    ...Array.from(html.matchAll(/<script\s+src="([^"]+)"/g), (m) => m[1]),
    ...Array.from(html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g), (m) => m[1]),
  ];

  assert.ok(refs.length > 0);
  for (const ref of refs) {
    assert.ok(fs.existsSync(path.resolve(htmlDir, ref)), `Missing sidepanel asset: ${ref}`);
  }
});

test('background service worker importScripts paths resolve on disk', () => {
  const manifest = loadManifest();
  const swPath = path.join(ROOT, manifest.background.service_worker);
  const swDir = path.dirname(swPath);
  const swSource = fs.readFileSync(swPath, 'utf8');

  const importBlock = swSource.match(/importScripts\(([\s\S]*?)\)/);
  assert.ok(importBlock, 'Expected importScripts call in background worker');

  const scriptRefs = Array.from(importBlock[1].matchAll(/'([^']+)'/g), (m) => m[1]);
  assert.ok(scriptRefs.length > 0);
  for (const ref of scriptRefs) {
    assert.ok(fs.existsSync(path.resolve(swDir, ref)), `Missing importScripts target: ${ref}`);
  }
});
