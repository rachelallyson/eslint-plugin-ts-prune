// ESLint Flat Config Example (ESLint v9+)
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
      // Set to 'warn' to show warnings, 'error' to fail the build
      'ts-prune/unused-exports': ['warn', {
        // Optional: ignore patterns
        ignorePatterns: ['**/*.test.ts', '**/*.stories.tsx'],
        // Optional: specify a custom tsconfig path
        tsConfigPath: './tsconfig.json',
        // Optional: ignore exports used within their own module but not externally
        ignoreUsedInModule: true
      }]
    }
  }
];