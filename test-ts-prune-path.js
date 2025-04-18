#!/usr/bin/env node

/**
 * This script checks if ts-prune can be found in various paths
 * and tells you which path is being used for execution
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

// Set debug mode
process.env.TS_PRUNE_DEBUG = 'true';
process.env.VSCODE_PID = '12345'; // Simulate VSCode environment

console.log('TS-PRUNE PATH DIAGNOSTIC');
console.log('========================\n');

// Check for ts-prune in node_modules/.bin
const localBinPath = path.join(process.cwd(), 'node_modules', '.bin', 'ts-prune');
console.log(`Checking local bin path: ${localBinPath}`);
if (fs.existsSync(localBinPath)) {
  console.log('✅ FOUND ts-prune in node_modules/.bin');
} else {
  console.log('❌ NOT FOUND in node_modules/.bin');
}

// Check parent directory
const parentBinPath = path.join(process.cwd(), '..', 'node_modules', '.bin', 'ts-prune');
console.log(`\nChecking parent node_modules: ${parentBinPath}`);
if (fs.existsSync(parentBinPath)) {
  console.log('✅ FOUND ts-prune in parent node_modules/.bin');
} else {
  console.log('❌ NOT FOUND in parent node_modules/.bin');
}

// Check global npm bin
try {
  const globalNpmPath = execSync('npm bin -g', { encoding: 'utf8' }).trim();
  const globalBinPath = path.join(globalNpmPath, 'ts-prune');
  console.log(`\nChecking global npm bin: ${globalBinPath}`);
  if (fs.existsSync(globalBinPath)) {
    console.log('✅ FOUND ts-prune in global npm bin');
  } else {
    console.log('❌ NOT FOUND in global npm bin');
  }
} catch (error) {
  console.log('\n❌ Could not check global npm bin path');
}

// Check PATH environment
console.log('\nChecking PATH environment variable:');
const pathEnv = process.env.PATH || '';
const pathDirs = pathEnv.split(path.delimiter);
let foundInPath = false;

for (const dir of pathDirs) {
  const tsPrunePath = path.join(dir, 'ts-prune');
  if (fs.existsSync(tsPrunePath)) {
    console.log(`✅ FOUND ts-prune in PATH: ${tsPrunePath}`);
    foundInPath = true;
  }
}

if (!foundInPath) {
  console.log('❌ ts-prune NOT FOUND in any PATH directory');
}

// Try running ts-prune directly
console.log('\n📋 Testing ts-prune execution:');
try {
  const output = execSync('ts-prune --help', { encoding: 'utf8' });
  console.log('✅ Can run ts-prune directly');
  console.log(`First line of output: ${output.split('\n')[0]}`);
} catch (error) {
  console.log('❌ CANNOT run ts-prune directly');
  console.log(`Error: ${error.message}`);
}

// Try running with npx
console.log('\n📋 Testing npx ts-prune:');
try {
  const output = execSync('npx ts-prune --help', { encoding: 'utf8' });
  console.log('✅ Can run with npx ts-prune');
  console.log(`First line of output: ${output.split('\n')[0]}`);
} catch (error) {
  console.log('❌ CANNOT run with npx ts-prune');
  console.log(`Error: ${error.message}`);
}

// Try running with local direct path
if (fs.existsSync(localBinPath)) {
  console.log('\n📋 Testing direct local path:');
  try {
    const output = execSync(`${localBinPath} --help`, { encoding: 'utf8' });
    console.log('✅ Can run with direct local path');
    console.log(`First line of output: ${output.split('\n')[0]}`);
  } catch (error) {
    console.log('❌ CANNOT run with direct local path');
    console.log(`Error: ${error.message}`);
  }
}

console.log('\n✨ Diagnostic complete');