#!/usr/bin/env node

/**
 * Main diagnostic script for ts-prune that runs all available diagnostics
 */

import { execSync } from 'child_process';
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

log.heading('\n✨ ts-prune Comprehensive Diagnostics ✨');
log.info('This script will run all diagnostic tools to help identify issues with ts-prune.\n');

// Get the directory of this script to properly find other diagnostic scripts
const getDiagnosticScripts = () => {
  // When running as bin from npm/npx, use node_modules/.bin directory
  // When running from source, use src/bin directory
  const scriptDir = path.dirname(new URL(import.meta.url).pathname);
  const possibleDirs = [
    scriptDir,
    path.join(process.cwd(), 'node_modules', '.bin'),
    path.join(process.cwd(), 'node_modules', '@kuzu-media', 'eslint-plugin-ts-prune', 'dist', 'bin'),
    path.join(process.cwd(), 'dist', 'bin'),
    path.join(process.cwd(), 'src', 'bin')
  ];

  return {
    testPaths: findScript(possibleDirs, 'ts-prune-test-paths') || findScript(possibleDirs, 'test-paths'),
    testDirect: findScript(possibleDirs, 'ts-prune-test-direct') || findScript(possibleDirs, 'test-direct'),
    fixTsconfig: findScript(possibleDirs, 'ts-prune-fix-tsconfig') || findScript(possibleDirs, 'fix-tsconfig')
  };
};

function findScript(directories, scriptName) {
  for (const dir of directories) {
    const scriptPath = path.join(dir, scriptName);
    if (fs.existsSync(scriptPath)) {
      return scriptPath;
    }

    // Also check with .js extension
    const scriptPathJs = `${scriptPath}.js`;
    if (fs.existsSync(scriptPathJs)) {
      return scriptPathJs;
    }
  }
  return null;
}

// Check environment
log.heading('\n1. Environment Check');
log.info('-----------------');

log.info('Node version: ' + process.version);
log.info('Platform: ' + process.platform);
log.info('Current directory: ' + process.cwd());

// Check if TS_PRUNE_DEBUG is set
const debugEnabled = process.env.TS_PRUNE_DEBUG === 'true';
log.info('TS_PRUNE_DEBUG: ' + (debugEnabled ? '✅ Enabled' : '❌ Disabled'));

// Check if VSCODE_PID is set
const inVSCode = !!process.env.VSCODE_PID;
log.info('Running in VSCode: ' + (inVSCode ? '✅ Yes' : '❌ No'));

// Run diagnostic scripts
const scripts = getDiagnosticScripts();

// Run ts-prune installation check
log.heading('\n2. ts-prune Installation Check');
log.info('----------------------------');

try {
  const tsPrunePath = path.join(process.cwd(), 'node_modules', '.bin', 'ts-prune');
  if (fs.existsSync(tsPrunePath)) {
    log.success(`✅ ts-prune binary found at: ${tsPrunePath}`);
  } else {
    log.error(`❌ ts-prune binary NOT found at: ${tsPrunePath}`);
    log.info('Try running: npm install ts-prune --save-dev');
  }
} catch (error) {
  log.error(`Error checking ts-prune installation: ${error.message}`);
}

// Check for tsconfig.json
log.heading('\n3. TSConfig Check');
log.info('----------------');

if (scripts.testPaths) {
  log.info('Running path diagnostics to check for tsconfig.json...');
  log.info('Note: The path diagnostic will show a "Test double path" - this is a deliberate test, not an actual issue.');
  try {
    execSync(`node "${scripts.testPaths}"`, { stdio: 'inherit' });
  } catch (error) {
    log.error(`Error running path diagnostics: ${error.message}`);
  }
} else {
  log.warn('⚠️ Path diagnostics script not found. Skipping tsconfig.json check.');

  // Fallback to simple check
  const tsconfigPath = path.join(process.cwd(), 'tsconfig.json');
  if (fs.existsSync(tsconfigPath)) {
    log.success(`✅ Found tsconfig.json at: ${tsconfigPath}`);

    // Check if it's valid JSON
    try {
      JSON.parse(fs.readFileSync(tsconfigPath, 'utf8'));
      log.success('✅ tsconfig.json is valid JSON');
    } catch (error) {
      log.error(`❌ tsconfig.json has JSON syntax errors: ${error.message}`);
      log.info('You can fix it by running: npx ts-prune-fix-tsconfig');
    }
  } else {
    log.error('❌ tsconfig.json not found in the current directory!');
  }
}

// Test direct execution
log.heading('\n4. Direct Execution Test');
log.info('------------------------');

if (scripts.testDirect) {
  log.info('Testing direct execution of ts-prune...');
  try {
    execSync(`node "${scripts.testDirect}"`, { stdio: 'inherit' });
  } catch (error) {
    log.error(`Error testing direct execution: ${error.message}`);
  }
} else {
  log.warn('⚠️ Direct execution test script not found. Skipping direct execution test.');
}

// Provide troubleshooting tips
log.heading('\n5. Troubleshooting Tips');
log.info('---------------------');

// Add a section specifically about double path issues
log.heading('\n6. Path Duplication Check');
log.info('----------------------');
log.info('Checking for potential path duplication issues...');

// Check if the project path contains duplicated segments
const projectPath = process.cwd();
const pathParts = projectPath.split(path.sep).filter(Boolean);
const uniqueParts = new Set(pathParts);

if (pathParts.length !== uniqueParts.size) {
  log.warn(`⚠️ Your project path contains duplicated directory names: ${projectPath}`);
  log.info('This might cause issues with path resolution in some tools.');
} else {
  log.success('✅ No duplicated directory names in your project path.');
}

// Look for problematic path patterns
let foundDuplication = false;
for (let i = 0; i < pathParts.length - 2; i++) {
  for (let j = i + 1; j < pathParts.length - 1; j++) {
    // Look for sequences of 2+ matching directory names
    if (pathParts[i] === pathParts[j] && pathParts[i+1] === pathParts[j+1]) {
      const pattern = `${pathParts[i]}/${pathParts[i+1]}`;
      log.warn(`⚠️ Found duplicated directory pattern: ${pattern}`);
      foundDuplication = true;
    }
  }
}

if (!foundDuplication) {
  log.success('✅ No problematic directory patterns detected.');
}

// Test double path case that would cause errors
const doublePath = path.join(projectPath, projectPath, 'tsconfig.json');
log.info(`Testing potential troublesome path: ${doublePath}`);
if (fs.existsSync(doublePath)) {
  log.error(`❌ Double path exists: ${doublePath} - this will cause issues!`);
} else {
  log.success(`✅ Double path does not exist (expected behavior): ${doublePath}`);
}

// Check for duplicate project flags
log.info('\nDetecting potential command line duplication issues:');
log.info('When ts-prune is invoked with duplicate --project flags, it can fail with path errors.');
log.info('This plugin now prevents duplicate project flags from being passed to ts-prune.');
log.info('If you still encounter issues, try these solutions:');
log.info('1. Run ts-prune directly with a single project flag:');
log.info('   npx ts-prune -p ./tsconfig.json');
log.info('2. Set the TS_PRUNE_DEBUG=true environment variable to see detailed debug output');
log.info('3. Use this ESLint config to rely on the internal scanner:');
log.info('   "ts-prune/unused-exports": ["warn", { "disableInternalScanner": true }]');

log.info('\nFor more detailed path diagnostics, run:');
log.info('npx ts-prune-fix-paths');

// Existing troubleshooting tips
log.info('If you\'re experiencing issues with ts-prune in ESLint, try:');
log.info('1. Enable debug mode:');
log.info('   TS_PRUNE_DEBUG=true npx eslint src/myfile.ts');
log.info('2. Fix tsconfig.json syntax errors:');
log.info('   npx ts-prune-fix-tsconfig');
log.info('3. Update your ESLint config to disable the AST fallback:');
log.info('   "ts-prune/unused-exports": ["warn", { "disableInternalScanner": true }]');
log.info('4. Run ts-prune directly to verify it works:');
log.info('   npx ts-prune');
log.info('5. Check the ts-prune GitHub issues for similar problems:');
log.info('   https://github.com/nadeesha/ts-prune/issues');

log.heading('\n✨ Diagnostics Complete ✨');