#!/usr/bin/env node

/**
 * This script fixes common syntax issues in tsconfig.json
 * - Removes trailing commas
 * - Ensures all property names are double-quoted
 */

import fs from 'fs';
import path from 'path';

console.log('TSConfig Syntax Fixer');
console.log('=====================\n');

// Path to tsconfig (default or from args)
const tsconfigPath = process.argv[2] || 'tsconfig.json';
const fullPath = path.resolve(process.cwd(), tsconfigPath);

console.log(`Checking ${fullPath}...\n`);

if (!fs.existsSync(fullPath)) {
  console.error(`Error: ${tsconfigPath} not found!`);
  process.exit(1);
}

// Read the tsconfig file
let content;
try {
  content = fs.readFileSync(fullPath, 'utf8');
  console.log('Successfully read tsconfig file');
} catch (error) {
  console.error(`Error reading file: ${error.message}`);
  process.exit(1);
}

// Create a backup
try {
  const backupPath = `${fullPath}.bak`;
  fs.writeFileSync(backupPath, content);
  console.log(`Created backup at ${backupPath}`);
} catch (error) {
  console.error(`Error creating backup: ${error.message}`);
}

// First check if we can parse it directly - maybe it's valid JSON
try {
  JSON.parse(content);
  console.log('✅ The tsconfig.json file is already valid JSON! No fixes needed.');
  process.exit(0);
} catch (error) {
  console.log(`Found JSON syntax error: ${error.message}`);
  console.log('Attempting to fix common issues...');
}

// Fix common issues:

// 1. Remove trailing commas in objects and arrays
// This regex finds trailing commas before a closing bracket
let fixed = content.replace(/,(\s*[}\]])/g, '$1');

// 2. Make sure property names are quoted
// This is more complex - we need to find property names that aren't quoted
const propNameRegex = /(\s*)([a-zA-Z0-9_$]+)(\s*):(\s*)/g;
fixed = fixed.replace(propNameRegex, '$1"$2"$3:$4');

// Try to parse the fixed content
let valid = false;
try {
  JSON.parse(fixed);
  valid = true;
  console.log('✅ Successfully fixed JSON syntax issues!');
} catch (error) {
  console.error(`Still found issues after fixing: ${error.message}`);
  console.log('\nManual fix required. Common problems:');
  console.log('1. Single quotes instead of double quotes');
  console.log('2. JS-style comments (// or /* */)');
  console.log('3. Unquoted or incorrectly quoted values');
}

if (valid) {
  // Write the fixed content
  try {
    fs.writeFileSync(fullPath, fixed);
    console.log(`Updated ${tsconfigPath} with fixed syntax`);
  } catch (error) {
    console.error(`Error writing fixed file: ${error.message}`);
    process.exit(1);
  }
}

console.log('\nDone!');