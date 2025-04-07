# eslint-plugin-ts-prune

ESLint plugin to detect unused TypeScript exports using ts-prune.

## Installation

First, install the plugin and its dependencies:

```bash
npm install --save-dev eslint-plugin-ts-prune ts-prune
# or
yarn add --dev eslint-plugin-ts-prune ts-prune
# or
pnpm add -D eslint-plugin-ts-prune ts-prune
```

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
    plugins: {
      'ts-prune': tsPrunePlugin
    },
    rules: {
      'ts-prune/unused-exports': 'warn'
    }
  }
];
```

## Rule Configuration

The `ts-prune/unused-exports` rule accepts an options object with the following properties:

```json
{
  "rules": {
    "ts-prune/unused-exports": ["warn", {
      "ignorePatterns": ["**/*.test.ts", "**/*.stories.tsx"],
      "tsConfigPath": "./tsconfig.json"
    }]
  }
}
```

### Options

- `ignorePatterns`: An array of glob patterns to ignore when checking for unused exports
- `tsConfigPath`: The path to your TypeScript configuration file (default: looks for tsconfig.json in the project root)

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

## License

MIT