import { test } from 'node:test';
import assert from 'node:assert/strict';

import plugin from '../dist/index.js';

test('plugin exposes the unused-exports rule', () => {
  assert.ok(plugin.rules, 'plugin.rules should exist');
  const rule = plugin.rules['unused-exports'];
  assert.ok(rule, 'unused-exports rule should be registered');
  assert.equal(typeof rule.create, 'function', 'rule.create should be a function');
  assert.ok(rule.meta, 'rule should have meta');
});

test('rule meta declares a valid options schema', () => {
  const { schema } = plugin.rules['unused-exports'].meta;
  assert.ok(Array.isArray(schema), 'schema should be an array');
  const props = schema[0].properties;
  // The documented options should all be present in the schema.
  for (const opt of [
    'ignorePatterns',
    'tsConfigPath',
    'ignoreUsedInModule',
    'disableInternalScanner',
    'disableVscodeAstFallback',
  ]) {
    assert.ok(opt in props, `schema should declare the "${opt}" option`);
  }
  assert.equal(schema[0].additionalProperties, false, 'schema should reject unknown options');
});

test('plugin ships recommended, strict, and all config presets', () => {
  assert.ok(plugin.configs, 'plugin.configs should exist');
  assert.equal(plugin.configs.recommended.rules['ts-prune/unused-exports'], 'warn');
  assert.equal(plugin.configs.strict.rules['ts-prune/unused-exports'], 'error');
  assert.ok(plugin.configs.all.rules['ts-prune/unused-exports']);
});
