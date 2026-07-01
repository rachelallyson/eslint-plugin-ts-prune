import { test } from 'node:test';
import assert from 'node:assert/strict';

import { isEntryPoint, shouldIgnoreExport } from '../dist/utils.js';

// ---------------------------------------------------------------------------
// isEntryPoint — which files are treated as entry points (default exports and,
// for Next.js special files, certain named exports are spared).
// ---------------------------------------------------------------------------

test('isEntryPoint: library entry points', () => {
  assert.equal(isEntryPoint('src/index.ts'), true);
  assert.equal(isEntryPoint('src/index.tsx'), true);
  assert.equal(isEntryPoint('index.ts'), true);
  // Any index file is currently treated as an entry point, not just src/index.
  assert.equal(isEntryPoint('src/components/index.ts'), true);
});

test('isEntryPoint: Next.js special files', () => {
  assert.equal(isEntryPoint('app/page.tsx'), true);
  assert.equal(isEntryPoint('app/layout.tsx'), true);
  assert.equal(isEntryPoint('app/blog/route.ts'), true);
  assert.equal(isEntryPoint('middleware.ts'), true);
  assert.equal(isEntryPoint('app/loading.tsx'), true);
  assert.equal(isEntryPoint('app/error.tsx'), true);
  assert.equal(isEntryPoint('app/not-found.tsx'), true);
  assert.equal(isEntryPoint('next.config.js'), true);
  assert.equal(isEntryPoint('next.config.ts'), true);
  assert.equal(isEntryPoint('next-env.d.ts'), true);
});

test('isEntryPoint: ordinary source files are not entry points', () => {
  assert.equal(isEntryPoint('src/components/Button.tsx'), false);
  assert.equal(isEntryPoint('src/utils.ts'), false);
  assert.equal(isEntryPoint('lib/helpers.ts'), false);
  // A file that merely contains "page" in its name is not a Next.js page.
  assert.equal(isEntryPoint('src/pageHelpers.ts'), false);
});

// ---------------------------------------------------------------------------
// shouldIgnoreExport — per-export ignore logic layered on top of isEntryPoint.
// ---------------------------------------------------------------------------

test('shouldIgnoreExport: default export of entry points is ignored', () => {
  assert.equal(shouldIgnoreExport('app/page.tsx', 'default'), true);
  assert.equal(shouldIgnoreExport('app/layout.tsx', 'default'), true);
  assert.equal(shouldIgnoreExport('app/blog/route.ts', 'default'), true);
  assert.equal(shouldIgnoreExport('src/index.ts', 'default'), true);
});

test('shouldIgnoreExport: default export of ordinary files is NOT ignored', () => {
  assert.equal(shouldIgnoreExport('src/components/Button.tsx', 'default'), false);
  assert.equal(shouldIgnoreExport('src/utils.ts', 'default'), false);
});

test('shouldIgnoreExport: Next.js page special exports are ignored', () => {
  assert.equal(shouldIgnoreExport('app/page.tsx', 'generateMetadata'), true);
  assert.equal(shouldIgnoreExport('app/page.tsx', 'generateStaticParams'), true);
});

test('shouldIgnoreExport: Next.js layout metadata export is ignored', () => {
  assert.equal(shouldIgnoreExport('app/layout.tsx', 'metadata'), true);
});

test('shouldIgnoreExport: Next.js route handlers are ignored', () => {
  for (const method of ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']) {
    assert.equal(shouldIgnoreExport('app/api/route.ts', method), true, `${method} should be ignored in route.ts`);
  }
});

test('shouldIgnoreExport: special exports only apply to the matching file type', () => {
  // GET only matters in a route file, not a page.
  assert.equal(shouldIgnoreExport('app/page.tsx', 'GET'), false);
  // metadata only matters in a layout, not a route.
  assert.equal(shouldIgnoreExport('app/api/route.ts', 'metadata'), false);
  // generateMetadata only matters in a page, not a layout.
  assert.equal(shouldIgnoreExport('app/layout.tsx', 'generateMetadata'), false);
});

test('shouldIgnoreExport: ordinary named exports are never ignored', () => {
  assert.equal(shouldIgnoreExport('src/components/Button.tsx', 'formatButtonText'), false);
  assert.equal(shouldIgnoreExport('app/page.tsx', 'someHelper'), false);
});

// Documents the current, intentional behavior: a *named* export from a library
// entry point (e.g. `main` from src/index.ts) is still flagged. Library authors
// who want their public API spared should use the rule's `ignorePatterns` option.
test('shouldIgnoreExport: named exports from index files are NOT auto-ignored', () => {
  assert.equal(shouldIgnoreExport('src/index.ts', 'main'), false);
  assert.equal(shouldIgnoreExport('src/index.ts', 'helper'), false);
});
