#!/usr/bin/env node
/**
 * Packages the loadable Chrome MV3 extension into dist/ai-coding-mentor-v<version>.zip.
 * Excludes tests, docs, scripts, git files, and dev tooling.
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
const version = manifest.version || '1.0';
const archiveName = `ai-coding-mentor-v${version}.zip`;
const archivePath = path.join(DIST_DIR, archiveName);

fs.mkdirSync(DIST_DIR, { recursive: true });
if (fs.existsSync(archivePath)) {
  fs.unlinkSync(archivePath);
}

const entriesToPack = ['manifest.json', 'src', 'vendor'].filter((entry) =>
  fs.existsSync(path.join(ROOT, entry))
);

execFileSync('zip', ['-rq', archivePath, ...entriesToPack, '-x', '*.DS_Store'], {
  cwd: ROOT,
  stdio: 'inherit',
});

const stats = fs.statSync(archivePath);
console.log(`Packaged ${path.relative(ROOT, archivePath)} (${stats.size} bytes)`);
