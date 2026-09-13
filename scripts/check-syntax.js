#!/usr/bin/env node
/**
 * Runs `node --check` across every first-party JS file in src/, scripts/, and tests/.
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const TARGET_DIRS = ['src', 'scripts', 'tests'];

function collectJsFiles(dir) {
  const fullDir = path.join(ROOT, dir);
  if (!fs.existsSync(fullDir)) return [];

  const entries = fs.readdirSync(fullDir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectJsFiles(relPath));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      files.push(relPath);
    }
  }
  return files;
}

const files = TARGET_DIRS.flatMap(collectJsFiles);
for (const file of files) {
  execFileSync(process.execPath, ['--check', path.join(ROOT, file)], { stdio: 'inherit' });
}

console.log(`Syntax OK (${files.length} files checked).`);
