#!/usr/bin/env node

/**
 * This script runs ESLint with ts-prune integration in debug mode
 * It simulates VSCode environment for testing purposes
 */

// Simulate VS Code environment
process.env.VSCODE_PID = '12345';
process.env.TS_PRUNE_DEBUG = 'true';

import { execSync } from 'child_process';
import path from 'path';

// Path to test
const pathToTest = './src/usedExports.tsx';

// Run ESLint with debug output
console.log(`Running ESLint on ${pathToTest} in simulated VSCode environment...\n`);

try {
  const output = execSync(`npx eslint --config eslint.config.js --no-error-on-unmatched-pattern ${pathToTest}`, {
    encoding: 'utf8',
    env: process.env
  });

  console.log('ESLint completed successfully:');
  console.log(output);
} catch (error) {
  console.log('ESLint found issues:');
  if (error.stdout) console.log(error.stdout);
  if (error.stderr) console.error(error.stderr);
}

console.log('\nTest completed. Check the output above for ts-prune debug information.');