#!/usr/bin/env node

/**
 * This script tests ESLint with ts-prune in a simulated VSCode environment
 * and explicitly sets the path to ts-prune
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

// Simulate VSCode environment
process.env.VSCODE_PID = '12345';
process.env.TS_PRUNE_DEBUG = 'true';

console.log('VSCode Integration Test');
console.log('======================\n');

// Find ts-prune binary
const localBinPath = path.join(process.cwd(), 'node_modules', '.bin', 'ts-prune');
if (fs.existsSync(localBinPath)) {
  console.log(`✅ Found ts-prune at: ${localBinPath}`);
  process.env.TS_PRUNE_PATH = localBinPath;
} else {
  console.log('❌ Local ts-prune binary not found. Will try to use npx fallback.');
}

// Set NODE_PATH to ensure ESLint can find dependencies
process.env.NODE_PATH = path.join(process.cwd(), 'node_modules');

// Pick a file to test
const fileToTest = process.argv[2] || './src/utils.ts';
console.log(`Testing file: ${fileToTest}`);

// Create a temp ESLint config that disables the AST fallback
const tempConfigPath = path.join(process.cwd(), '.temp-eslint-config.js');
const configContent = `
export default [
  {
    files: ['**/*.ts', '**/*.tsx'],
    plugins: {
      'ts-prune': {
        rules: {
          'unused-exports': {
            create: function(context) {
              return {
                Program(node) {
                  console.log('Rule is being executed on:', context.getFilename());
                }
              };
            }
          }
        }
      }
    },
    rules: {
      'ts-prune/unused-exports': ['warn', {
        disableInternalScanner: true
      }]
    }
  }
];
`;

try {
  fs.writeFileSync(tempConfigPath, configContent);
  console.log('Created temporary ESLint config with disableInternalScanner: true');

  console.log('\nRunning ESLint with custom config...');
  try {
    // Execute ESLint on target file
    const eslintPath = path.join(process.cwd(), 'node_modules', '.bin', 'eslint');
    const eslintCmd = fs.existsSync(eslintPath) ? eslintPath : 'npx eslint';

    const output = execSync(`${eslintCmd} --debug --config ${tempConfigPath} ${fileToTest}`, {
      encoding: 'utf8',
      env: process.env
    });

    console.log('\n✅ ESLint completed successfully:');
    console.log(output);
  } catch (error) {
    console.log('\n⚠️ ESLint found issues or encountered errors:');
    if (error.stdout) console.log(error.stdout);
    if (error.stderr) console.log(error.stderr);
  }
} catch (error) {
  console.error(`Error: ${error.message}`);
} finally {
  // Clean up temp file
  if (fs.existsSync(tempConfigPath)) {
    fs.unlinkSync(tempConfigPath);
    console.log('\nRemoved temporary ESLint config');
  }
}

console.log('\n✨ Test completed. Check the output above for ts-prune debug information.');