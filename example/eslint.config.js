import tsEslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import tsPrunePlugin from '@rachelallyson/eslint-plugin-ts-prune';

export default [
  {
    // Global configuration
    ignores: ['node_modules/**', 'eslint.config.js'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: './tsconfig.json',
        ecmaVersion: 2020,
        sourceType: 'module'
      }
    },
    // Enable Node.js global variables
    linterOptions: {
      reportUnusedDisableDirectives: true
    }
  },
  {
    // Apply to all TypeScript/JavaScript files
    files: ['**/*.ts', '**/*.tsx'],
    plugins: {
      '@typescript-eslint': tsEslint,
      'ts-prune': tsPrunePlugin
    },
    languageOptions: {
      globals: {
        node: true
      }
    },
    rules: {
      // ts-prune rules
      'ts-prune/unused-exports': ['error', {
        ignorePatterns: ['**/types/**'],
        ignoreUsedInModule: true,
        disableVscodeAstFallback: true
      }],

      // Explicitly set rules instead of using recommended preset
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/ban-ts-comment': 'warn',
      'no-unused-vars': 'off'
    }
  }
];