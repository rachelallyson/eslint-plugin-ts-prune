#!/usr/bin/env node

/**
 * This script tests direct execution of ts-prune with nodejs
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

console.log('Testing direct ts-prune execution');
console.log('=================================\n');

// Find ts-prune binary
const tsPrunePath = path.join(process.cwd(), 'node_modules', '.bin', 'ts-prune');
if (!fs.existsSync(tsPrunePath)) {
  console.error(`ERROR: ts-prune not found at ${tsPrunePath}`);
  process.exit(1);
}

console.log(`Found ts-prune at: ${tsPrunePath}`);

// Get node executable path
const nodePath = process.execPath;
console.log(`Using Node.js: ${nodePath}`);

try {
  console.log('\nAttempting to execute ts-prune directly...');
  console.log(`Command: ${nodePath} ${tsPrunePath} --help`);

  const output = execSync(`${nodePath} ${tsPrunePath} --help`, {
    encoding: 'utf8'
  });

  console.log('\nSuccess! Output:');
  console.log('----------------');
  console.log(output);
} catch (error) {
  console.error('\nExecution failed:');
  console.error(error.message);
  if (error.stderr) console.error('STDERR:', error.stderr);
  if (error.stdout) console.error('STDOUT:', error.stdout);
}

console.log('\nTest completed.');