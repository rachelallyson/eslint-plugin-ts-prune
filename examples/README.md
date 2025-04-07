# Examples for eslint-plugin-ts-prune

This directory contains example configurations for using the eslint-plugin-ts-prune in different project setups.

## Flat Config (ESLint v9+)

For projects using ESLint's newer flat config format, see the `flat-config` directory.

```js
// eslint.config.js
import tsPrunePlugin from 'eslint-plugin-ts-prune';

export default [
  {
    // Apply to TypeScript files
    files: ['**/*.ts', '**/*.tsx'],

    // Add the ts-prune plugin
    plugins: {
      'ts-prune': tsPrunePlugin
    },

    // Configure the rule
    rules: {
      'ts-prune/unused-exports': 'warn'
    }
  }
];
```

## Traditional Config (ESLint v8 and below)

For projects using the traditional `.eslintrc.json` format, see the `traditional-config` directory.

```json
{
  "plugins": ["ts-prune"],
  "rules": {
    "ts-prune/unused-exports": "warn"
  }
}
```

Or use the recommended configuration:

```json
{
  "extends": ["plugin:ts-prune/recommended"]
}
```

## CLI Usage

You can also use the included CLI tool:

```bash
npx ts-prune-lint
```

This will run ESLint with the ts-prune plugin and display a clean, color-coded report of all unused exports in your project.

You can add it to your package.json scripts:

```json
{
  "scripts": {
    "find-unused-exports": "ts-prune-lint"
  }
}
```