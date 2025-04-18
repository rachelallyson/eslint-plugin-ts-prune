#!/usr/bin/env node

/**
 * This script tests path resolution for tsconfig.json
 */

import path from 'path';
import fs from 'fs';

console.log('Path Resolution Diagnostic');
console.log('=========================\n');

// Get current working directory
const cwd = process.cwd();
console.log(`Current working directory: ${cwd}`);

// Check for tsconfig.json in various locations
const locations = [
  'tsconfig.json',
  './tsconfig.json',
  path.join(cwd, 'tsconfig.json'),
  path.resolve(cwd, 'tsconfig.json')
];

console.log('\nChecking for tsconfig.json in various locations:');
for (const location of locations) {
  const exists = fs.existsSync(location);
  const absolutePath = path.isAbsolute(location) ? location : path.resolve(cwd, location);
  console.log(`- ${location}: ${exists ? '✅ EXISTS' : '❌ NOT FOUND'} (absolute: ${absolutePath})`);
}

// Check for potential problematic paths
console.log('\nChecking for problematic double paths (Diagnostic test only):');
const doublePath = path.join(cwd, cwd, 'tsconfig.json');
console.log(`Test double path: ${doublePath}`);
console.log(`Exists: ${fs.existsSync(doublePath) ? '✅ YES' : '❌ NO'}`);
console.log('Note: This is an intentional test to check path handling, not an actual issue in your project.');

// Look for any tsconfig.json files in the directory
console.log('\nSearching for any tsconfig*.json files:');
try {
  const files = fs.readdirSync(cwd);
  const configFiles = files.filter(file => file.includes('tsconfig') && file.endsWith('.json'));

  if (configFiles.length > 0) {
    console.log('Found tsconfig files:');
    configFiles.forEach(file => {
      const stats = fs.statSync(path.join(cwd, file));
      console.log(`- ${file} (${stats.size} bytes, modified: ${stats.mtime.toISOString()})`);
    });
  } else {
    console.log('No tsconfig*.json files found in the current directory!');
  }
} catch (error) {
  console.error(`Error searching directory: ${error.message}`);
}

// Test paths used by ts-prune
console.log('\nTesting how ts-prune would resolve paths:');

// Function to simulate ts-prune path resolution
function simulateTsPrunePaths(providedPath) {
  const resolvedPath = providedPath
    ? path.isAbsolute(providedPath)
      ? providedPath
      : path.resolve(cwd, providedPath)
    : path.resolve(cwd, 'tsconfig.json');

  return {
    provided: providedPath,
    resolved: resolvedPath,
    exists: fs.existsSync(resolvedPath)
  };
}

const testPaths = [
  null, // default
  'tsconfig.json',
  './tsconfig.json',
  path.join(cwd, 'tsconfig.json'),
  'tsconfig.dev.json'
];

testPaths.forEach(testPath => {
  const result = simulateTsPrunePaths(testPath);
  console.log(`- ${result.provided || '(default)'}: ${result.exists ? '✅' : '❌'} ${result.resolved}`);
});

console.log('\nDiagnostic complete');