import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const exampleDir = path.resolve(__dirname, '..', 'example');
const eslintBin = path.join(exampleDir, 'node_modules', '.bin', 'eslint');

// The integration test drives the real rule (which shells out to ts-prune) via
// ESLint against the example fixtures. It needs the example's deps installed.
const ready = existsSync(eslintBin);

/**
 * Run ESLint in the example project and return a map of
 * basename(filePath) -> Set of export names flagged by ts-prune/unused-exports.
 */
function runLint() {
  let stdout;
  try {
    stdout = execFileSync(eslintBin, ['--config', 'eslint.config.js', './src', '--format', 'json'], {
      cwd: exampleDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    // ESLint exits non-zero when it reports errors; the JSON report is on stdout.
    stdout = err.stdout;
  }
  assert.ok(stdout, 'ESLint should produce JSON output');
  const report = JSON.parse(stdout);

  const byFile = new Map();
  for (const result of report) {
    const names = new Set();
    for (const msg of result.messages) {
      if (msg.ruleId !== 'ts-prune/unused-exports') continue;
      const m = msg.message.match(/(?:Unused|Potentially unused) export: '([^']+)'/);
      if (m) names.add(m[1]);
    }
    byFile.set(path.basename(result.filePath), names);
  }
  return byFile;
}

test('integration: flags genuinely unused exports', { skip: ready ? false : 'run `npm install` in example/ first' }, () => {
  const byFile = runLint();

  const usedExports = byFile.get('usedExports.tsx') ?? new Set();
  assert.ok(usedExports.has('unusedFunction'), 'unusedFunction should be flagged');
  assert.ok(usedExports.has('UNUSED_CONSTANT'), 'UNUSED_CONSTANT should be flagged');

  const button = byFile.get('Button.tsx') ?? new Set();
  assert.ok(button.has('BUTTON_VARIANTS'), 'BUTTON_VARIANTS should be flagged');
  assert.ok(button.has('formatButtonText'), 'formatButtonText should be flagged');
});

test('integration: does NOT flag exports that are actually used', { skip: ready ? false : 'run `npm install` in example/ first' }, () => {
  const byFile = runLint();

  const usedExports = byFile.get('usedExports.tsx') ?? new Set();
  assert.ok(!usedExports.has('usedFunction'), 'usedFunction is imported and must not be flagged');

  // Button and IconButton are used by the Next.js page — must not be flagged.
  const button = byFile.get('Button.tsx') ?? new Set();
  assert.ok(!button.has('Button'), 'Button is used and must not be flagged');
  assert.ok(!button.has('IconButton'), 'IconButton is used and must not be flagged');
});

test('integration: ignores the default export of a Next.js page', { skip: ready ? false : 'run `npm install` in example/ first' }, () => {
  const byFile = runLint();
  const page = byFile.get('page.tsx') ?? new Set();
  assert.equal(page.size, 0, 'the Next.js page default export should not be flagged');
});

test('integration: respects ignoreUsedInModule for internally-used exports', { skip: ready ? false : 'run `npm install` in example/ first' }, () => {
  const byFile = runLint();
  const reExports = byFile.get('reExports.ts') ?? new Set();
  // `internallyUsedFunction` and `config` are only used within the module; with
  // ignoreUsedInModule enabled in the example config they must not be flagged.
  assert.ok(!reExports.has('internallyUsedFunction'), 'internallyUsedFunction is used in module');
  assert.ok(!reExports.has('config'), 'config is used in module');
});
