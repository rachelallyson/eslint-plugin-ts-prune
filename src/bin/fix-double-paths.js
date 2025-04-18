#!/usr/bin/env node

/**
 * This script helps identify and fix double path issues in ts-prune
 * These happen when a path is accidentally duplicated like:
 * /path/to/project/path/to/project/tsconfig.json
 */

import fs from 'fs';
import path from 'path';
import chalk from 'chalk';

// Determine if chalk is available for coloring
const useColors = typeof chalk !== 'undefined';
const log = {
  info: (msg) => console.log(useColors ? chalk.cyan(msg) : msg),
  success: (msg) => console.log(useColors ? chalk.green(msg) : msg),
  warn: (msg) => console.log(useColors ? chalk.yellow(msg) : msg),
  error: (msg) => console.log(useColors ? chalk.red(msg) : msg),
  heading: (msg) => console.log(useColors ? chalk.bold.magenta(msg) : msg)
};

log.heading('\n🔍 Double Path Detector 🔍');
log.info('This script helps identify and fix path duplication issues in ts-prune\n');

// Get current working directory
const cwd = process.cwd();
log.info(`Current working directory: ${cwd}`);

// Check if the cwd appears multiple times in itself
const parts = cwd.split(path.sep).filter(Boolean);

// Check for doubled working directory in paths
const cwdDoublePath = path.join(cwd, cwd);
if (fs.existsSync(cwdDoublePath)) {
  log.error(`❌ CRITICAL: Double path exists: ${cwdDoublePath}`);
  log.info('This indicates a serious path resolution issue in your environment.');
} else {
  log.info(`Double CWD path check: ${cwdDoublePath}`);
  log.success('✅ Double path does not exist (expected behavior)');
}

// Look for duplicated directory patterns in your current path
log.heading('\nAnalyzing Path Structure');
log.info('This helps identify if your current directory path contains repetitive patterns');

// Look for duplicated directory paths
let hasDuplication = false;
for (let i = 0; i < parts.length; i++) {
  for (let j = i + 1; j < parts.length - 1; j++) {
    // Check for a sequence of directory names that repeat
    let sequenceLength = 1;
    while (
      i + sequenceLength <= parts.length &&
      j + sequenceLength <= parts.length &&
      parts[i + sequenceLength - 1] === parts[j + sequenceLength - 1]
    ) {
      sequenceLength++;
    }

    // If we found a meaningful sequence (more than 1 directory name)
    if (sequenceLength > 1) {
      const sequence = parts.slice(i, i + sequenceLength).join(path.sep);
      log.warn(`⚠️ Potential path duplication detected: "${sequence}" appears multiple times`);
      hasDuplication = true;
    }
  }
}

// Main issues to check for
log.heading('\nChecking for Common Path Issues');

// Check for tsconfig
const tsconfigPath = path.join(cwd, 'tsconfig.json');
if (fs.existsSync(tsconfigPath)) {
  log.success(`✅ Found tsconfig.json at: ${tsconfigPath}`);
} else {
  log.warn(`⚠️ No tsconfig.json found at: ${tsconfigPath}`);

  // Look for tsconfig.json in any subdirectory
  let found = false;
  function searchForTsconfig(dir, depth = 0) {
    if (depth > 3) return; // Don't go too deep

    try {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const fullPath = path.join(dir, file);
        try {
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory() && !file.startsWith('.') && file !== 'node_modules') {
            searchForTsconfig(fullPath, depth + 1);
          } else if (file === 'tsconfig.json') {
            log.success(`✅ Found a tsconfig.json at: ${fullPath}`);
            found = true;
          }
        } catch (e) {}
      }
    } catch (e) {}
  }

  searchForTsconfig(cwd);
  if (!found) {
    log.error('❌ No tsconfig.json found in nearby directories');
  }
}

// Check for ts-prune
const tsPrunePath = path.join(cwd, 'node_modules', '.bin', 'ts-prune');
if (fs.existsSync(tsPrunePath)) {
  log.success(`✅ Found ts-prune at: ${tsPrunePath}`);
} else {
  log.error(`❌ No ts-prune found at: ${tsPrunePath}`);
  log.info('Run: npm install ts-prune --save-dev');
}

// Look for double path issues in environment
log.heading('\nChecking Environment for Path Issues');

// Check PATH environment variable for duplications
const pathEnv = process.env.PATH || '';
const pathParts = pathEnv.split(path.delimiter);
const uniquePaths = new Set(pathParts);

if (pathParts.length !== uniquePaths.size) {
  log.warn(`⚠️ Your PATH environment variable contains ${pathParts.length - uniquePaths.size} duplicated entries`);
}

// Look for specific paths that might cause issues
for (const part of pathParts) {
  if (part.includes(cwd) && part.includes('node_modules')) {
    log.info(`Found relevant PATH entry: ${part}`);
  }
}

// Check process.env.NODE
if (process.env.NODE) {
  log.info(`NODE env variable is set to: ${process.env.NODE}`);
} else {
  log.info('NODE env variable is not set');
}

// Check for nested node_modules
let nestedNodeModules = [];
function findNestedNodeModules(dir, depth = 0, prefix = '') {
  if (depth > 3) return; // Don't go too deep

  try {
    const nodeModulesPath = path.join(dir, 'node_modules');
    if (fs.existsSync(nodeModulesPath) && fs.statSync(nodeModulesPath).isDirectory()) {
      if (prefix) {
        nestedNodeModules.push(`${prefix}/node_modules`);
      }

      // Check if it contains ts-prune
      const nestedTsPrune = path.join(nodeModulesPath, '.bin', 'ts-prune');
      if (fs.existsSync(nestedTsPrune)) {
        log.info(`Found ts-prune in nested node_modules: ${nestedTsPrune}`);
      }
    }

    const files = fs.readdirSync(dir);
    for (const file of files) {
      if (file === 'node_modules') continue;

      const fullPath = path.join(dir, file);
      try {
        if (fs.statSync(fullPath).isDirectory() && !file.startsWith('.')) {
          findNestedNodeModules(fullPath, depth + 1, prefix ? `${prefix}/${file}` : file);
        }
      } catch (e) {}
    }
  } catch (e) {}
}

findNestedNodeModules(cwd);

if (nestedNodeModules.length > 0) {
  log.warn(`⚠️ Found ${nestedNodeModules.length} nested node_modules directories`);
  log.info('This can sometimes cause path resolution issues');
}

// Troubleshooting tips
log.heading('\nTroubleshooting Tips');

log.info('If you\'re seeing path duplication errors, try these fixes:');
log.info('1. Make sure your paths are handled correctly in tsconfig.json');
log.info('2. Ensure you\'re using path.resolve() instead of path.join() for absolute paths');
log.info('3. Add this to your ESLint config:');
log.info('   "ts-prune/unused-exports": ["warn", { "disableInternalScanner": true }]');
log.info('4. Set explicit path for ts-prune in environment:');
log.info('   "TS_PRUNE_PATH=/absolute/path/to/node_modules/.bin/ts-prune"');
log.info('5. If all else fails, update the plugin to the latest version:');
log.info('   npm update @kuzu-media/eslint-plugin-ts-prune');

log.heading('\n✨ Path Check Complete ✨');