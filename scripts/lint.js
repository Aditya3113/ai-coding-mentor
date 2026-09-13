#!/usr/bin/env node
/**
 * Zero-dependency linter and format checker for AI Coding Mentor.
 * Enforces formatting rules (.editorconfig), JSON validity, JS syntax, and unsafe-pattern bans.
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const TEXT_EXTENSIONS = new Set(['.js', '.html', '.css', '.json', '.yml', '.yaml', '.md']);
const TARGET_DIRS = ['src', 'scripts', 'tests', '.github'];
const ROOT_FILES = ['manifest.json', 'package.json', 'README.md'];

const UNSAFE_PATTERNS = [
  { regex: /\bdebugger\b/, message: 'Remove debugger statement' },
  { regex: /\beval\s*\(/, message: 'Disallow eval()' },
  { regex: /\bnew\s+Function\s*\(/, message: 'Disallow new Function()' },
  { regex: /\bdocument\.write\s*\(/, message: 'Disallow document.write()' },
];

function collectFiles(dir) {
  const fullDir = path.join(ROOT, dir);
  if (!fs.existsSync(fullDir)) return [];

  const files = [];
  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(rel));
    } else if (entry.isFile() && TEXT_EXTENSIONS.has(path.extname(entry.name))) {
      files.push(rel);
    }
  }
  return files;
}

const files = [
  ...ROOT_FILES.filter((f) => fs.existsSync(path.join(ROOT, f))),
  ...TARGET_DIRS.flatMap(collectFiles),
];

const errors = [];

for (const relPath of files) {
  const fullPath = path.join(ROOT, relPath);
  const content = fs.readFileSync(fullPath, 'utf8');

  if (content.includes('\r\n')) {
    errors.push(`${relPath}: CRLF line endings detected (expected LF)`);
  }
  if (content.length > 0 && !content.endsWith('\n')) {
    errors.push(`${relPath}: Missing trailing newline at EOF`);
  }

  const lines = content.split('\n');
  lines.forEach((line, idx) => {
    if (/[ \t]+$/.test(line)) {
      errors.push(`${relPath}:${idx + 1}: Trailing whitespace`);
    }
  });

  const ext = path.extname(relPath);
  if (ext === '.json') {
    try {
      JSON.parse(content);
    } catch (err) {
      errors.push(`${relPath}: Invalid JSON (${err.message})`);
    }
  }

  if (ext === '.js') {
    try {
      execFileSync(process.execPath, ['--check', fullPath], { stdio: 'pipe' });
    } catch (err) {
      errors.push(`${relPath}: JS syntax error (${err.stderr?.toString().trim() || err.message})`);
    }

    if (!relPath.startsWith('scripts' + path.sep) && !relPath.startsWith('tests' + path.sep)) {
      lines.forEach((line, idx) => {
        for (const rule of UNSAFE_PATTERNS) {
          if (rule.regex.test(line)) {
            errors.push(`${relPath}:${idx + 1}: ${rule.message}`);
          }
        }
      });
    }
  }
}

if (errors.length > 0) {
  console.error(`Lint failed with ${errors.length} issue(s):\n` + errors.join('\n'));
  process.exit(1);
}

console.log(`Lint OK (${files.length} files checked).`);
