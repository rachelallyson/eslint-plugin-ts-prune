# @rachelallyson/eslint-plugin-ts-prune

ESLint plugin to detect unused TypeScript exports using ts-prune.

## Features

- Detects unused exports in both `.ts` and `.tsx` files
- Integrates with ESLint to report unused exports as warnings or errors
- Provides a CLI tool with formatted output for easy identification of unused code
- Configurable to ignore specific patterns or files
- Performance optimized - runs ts-prune only once per ESLint session

## Installation

First, install the plugin and its dependencies:

```bash
npm install --save-dev @rachelallyson/eslint-plugin-ts-prune ts-prune
# or
yarn add --dev @rachelallyson/eslint-plugin-ts-prune ts-prune
# or
pnpm add -D @rachelallyson/eslint-plugin-ts-prune ts-prune
```

## Requirements

This plugin requires:

- Node.js 18 or higher
- ESLint 9 or higher
- TypeScript 5 or higher

## Troubleshooting

### VSCode ESLint Extension Compatibility Issues

If you encountered errors like:
- `Error running ts-prune: Command failed: npx ts-prune /bin/sh: npx: command not found`
- `require is not defined`
- `env: node: No such file or directory`

These happen because VSCode's ESLint extension runs in a restricted environment that doesn't have access to:
- The normal PATH environment variables
- Shell commands like npx
- The Node.js executable in some cases
- CommonJS require() in some ESM contexts

**How this plugin handles these issues:**

As of version 1.x.x, the plugin implements a fallback approach that:
1. Uses a built-in TypeScript file scanner that works without any external dependencies
2. Performs basic export analysis without requiring shell access or external commands
3. Works in all VSCode extension environments regardless of PATH configuration
4. Avoids using Node.js subprocess spawning that can be problematic in extensions

This approach ensures the plugin works in VSCode without any configuration changes. It may report more unused exports than ts-prune would (false positives), but it enables the core functionality to work in all environments.

### Double Path Issue Fix (New in v1.1.15)

This version fixes a critical issue where ts-prune would fail with a "File not found" error when duplicate project paths were passed:

```
FileNotFoundError: File not found: /path/to/project/path/to/project/tsconfig.json
```

The v1.1.14 fix prevented duplicate `--project` flags, but in v1.1.15 we've further improved the fix by:

1. Converting absolute paths to relative paths when invoking ts-prune
2. Ensuring the path format is compatible with ts-prune's path resolution logic
3. Adding additional debug output to help diagnose path-related issues

If you were experiencing this issue in previous versions, upgrading to 1.1.15 should completely resolve it, even in complex directory structures.

If you still encounter path-related issues after upgrading, try these solutions:

1. Use a relative path in your ESLint config: `"tsConfigPath": "./tsconfig.json"`
2. Enable debug mode to see what's happening: `TS_PRUNE_DEBUG=true npx eslint file.ts`
3. Fix common `tsconfig.json` syntax errors: `npx ts-prune-fix-tsconfig`

### Fixing tsconfig.json issues

If ts-prune fails to resolve your project, a malformed `tsconfig.json` (trailing commas, unquoted properties) is a common cause. The plugin ships a helper to fix those:

```bash
npx ts-prune-fix-tsconfig
```

### Getting more accurate results in VSCode

If you want to avoid the AST fallback mechanism and get more accurate results in VSCode, disable the internal scanner so the plugin relies solely on ts-prune:

```js
// eslint.config.js (Flat config)
export default [
  {
    rules: {
      'ts-prune/unused-exports': ['warn', {
        disableInternalScanner: true
      }]
    }
  }
];
```

You can also point ESLint at an explicit Node runtime in your VSCode `settings.json` if the extension can't find one:

```json
"eslint.runtime": "/path/to/node",
"eslint.nodePath": "/path/to/node"
```

**For the best experience:**
1. Make sure `ts-prune` is installed locally in your project (`package.json` dependencies)
2. Ensure both .ts and .tsx files are included in your ESLint configuration
3. Try restarting VSCode after installing/updating the plugin
4. For precise results without false positives, use the CLI tool instead of VSCode

## Usage

There are multiple ways to use this plugin:

### 1. Command Line Interface (Recommended)

The package includes a CLI tool that provides a nicely formatted output:

```bash
npx ts-prune-lint
```

This will run ESLint with the ts-prune plugin and display a clean, color-coded report of all unused exports in your project.

You can also add it to your package.json scripts:

```json
{
  "scripts": {
    "find-unused-exports": "ts-prune-lint"
  }
}
```

### 2. ESLint Configuration

Add `ts-prune` to the plugins section of your `.eslintrc` configuration file:

```json
{
  "plugins": ["ts-prune"]
}
```

Then configure the rule:

```json
{
  "rules": {
    "ts-prune/unused-exports": "warn"
  }
}
```

### With ESLint flat config

If you're using ESLint flat config (ESLint v9+), you can use the plugin like this:

```js
import tsPrunePlugin from 'eslint-plugin-ts-prune';

export default [
  {
    files: ['**/*.ts', '**/*.tsx'],
    plugins: {
      'ts-prune': tsPrunePlugin
    },
    rules: {
      'ts-prune/unused-exports': 'warn'
    }
  }
];
```

## Common Configuration Issue

**Important**: Make sure your ESLint configuration includes both `.ts` and `.tsx` files in the `files` pattern. If only `.ts` files are included, the plugin won't check `.tsx` files:

```js
// ❌ Incorrect - only includes .ts files
files: ['**/*.ts']

// ✅ Correct - includes both .ts and .tsx files
files: ['**/*.ts', '**/*.tsx']
```

## Rule Configuration

The `ts-prune/unused-exports` rule accepts an options object with the following properties:

```json
{
  "rules": {
    "ts-prune/unused-exports": ["warn", {
      "ignorePatterns": ["**/*.test.ts", "**/*.stories.tsx"],
      "tsConfigPath": "./tsconfig.json",
      "ignoreUsedInModule": false,
      "disableInternalScanner": false
    }]
  }
}
```

### Options

- `ignorePatterns`: An array of glob patterns to ignore when checking for unused exports
- `tsConfigPath`: The path to your TypeScript configuration file (default: looks for tsconfig.json in the project root)
- `ignoreUsedInModule`: When true, ignores exports that are used within their own module
- `disableInternalScanner`: When true, disables the built-in fallback scanner (not recommended for VSCode integration)
- `disableVscodeAstFallback`: When true, disables the VSCode-specific AST fallback detection (use with `disableInternalScanner` to turn off all unused-export checks)

### Entry points and library public APIs

The rule ignores the **default** export of entry-point files (`index.ts`/`index.tsx`) and Next.js special files (`page`, `layout`, `route`, `middleware`, etc.). It does **not** automatically ignore *named* exports from those files — for example, `export function main()` in `src/index.ts` is still reported unless something imports it.

This is intentional: a named export nobody imports usually is dead code. But if a file is your library's public API surface (consumed by external packages, so it looks "unused" from inside the repo), exclude it with `ignorePatterns`:

```json
{
  "rules": {
    "ts-prune/unused-exports": ["warn", {
      "ignorePatterns": ["**/index.ts"]
    }]
  }
}
```

## Preset Configurations

This plugin provides three preset configurations:

### Recommended (Default)

```json
{
  "extends": ["plugin:ts-prune/recommended"]
}
```

This enables the `unused-exports` rule as a warning.

### Strict

```json
{
  "extends": ["plugin:ts-prune/strict"]
}
```

This enables the `unused-exports` rule as an error, making builds fail when unused exports are found.

### All

```json
{
  "extends": ["plugin:ts-prune/all"]
}
```

This enables all rules in the plugin (currently identical to recommended).

## CI Integration

The CLI tool returns a non-zero exit code when unused exports are found, making it suitable for CI environments. You can add this to your CI workflow to fail the build if unused exports are detected:

```yaml
# GitHub Actions example
- name: Check for unused exports
  run: npx ts-prune-lint
```

## Why use this plugin?

While ESLint has a rule (`import/no-unused-modules`) for detecting unused exports, it can be problematic:

1. It may not work well with the flat config format in ESLint v9+
2. It can be slow and memory-intensive on large projects
3. It sometimes reports false positives with certain project structures
4. It doesn't work well with certain module resolution strategies

This plugin leverages `ts-prune`, which uses TypeScript's compiler API for more reliable results, giving you better detection of unused exports.

## How it works

1. The plugin runs `ts-prune` when ESLint processes TypeScript files
2. It parses the output to identify unused exports in the current file
3. It matches the exports in the AST to properly report errors on the exact node
4. If the exact node can't be found, it falls back to line-based reporting

## Performance

As of version 1.1.0, this plugin has been significantly optimized for performance:

1. **Single Execution**: The plugin now runs ts-prune only once per ESLint session instead of for each file
2. **Enhanced Caching**: Results are cached for the entire linting session
3. **Reduced Logging**: Debug logs are only shown when explicitly enabled
4. **Lower Resource Usage**: Dramatically reduced process spawning and I/O operations

These optimizations make the plugin much faster and more resource-efficient, especially in larger projects where the previous implementation could cause performance issues.

### Debug Logging

If you need to see detailed logs for troubleshooting, you can enable debug mode by setting the environment variable:

```bash
# Enable debug logging
TS_PRUNE_DEBUG=true eslint .

# Or for the CLI tool
TS_PRUNE_DEBUG=true npx ts-prune-lint
```

## License

MIT