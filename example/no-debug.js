#!/usr/bin/env node

/**
 * This script runs ESLint with ts-prune integration without debug mode
 */

// Set VSCODE_PID but not debug mode
process.env.VSCODE_PID = '12345';
process.env.TS_PRUNE_DEBUG = 'false';

import { execSync } from 'child_process';
import path from 'path';

// Path to test
const pathToTest = './src/usedExports.tsx';

// Run ESLint without debug output
console.log(`Running ESLint on ${pathToTest} without debug mode...\n`);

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

console.log('\nTest completed. You should not see ts-prune debug information above.');