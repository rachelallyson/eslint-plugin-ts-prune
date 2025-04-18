#!/usr/bin/env node

import { spawnSync } from 'child_process';
import chalk from 'chalk';
import fs from 'fs';
import path from 'path';

console.log(chalk.bold('\n📊 Checking for unused exports with eslint-plugin-ts-prune...\n'));

// Only show verbose debug logs if explicitly requested
if (!process.env.TS_PRUNE_DEBUG) {
  process.env.TS_PRUNE_DEBUG = 'false';
}

// Find ESLint binary
let eslintBin = 'eslint';
const possiblePaths = [
  path.resolve(process.cwd(), './node_modules/.bin/eslint'),
  path.resolve(process.cwd(), '../node_modules/.bin/eslint')
];

const eslintPath = possiblePaths.find(p => fs.existsSync(p));
if (eslintPath) {
  eslintBin = eslintPath;
}

// Find ts-prune binary - this will be used by the plugin
const tsPrunePaths = [
  path.resolve(process.cwd(), './node_modules/.bin/ts-prune'),
  path.resolve(process.cwd(), '../node_modules/.bin/ts-prune')
];
const tsPrunePath = tsPrunePaths.find(p => fs.existsSync(p));
if (tsPrunePath) {
  // Add the directory containing ts-prune to PATH
  const tsPruneDir = path.dirname(tsPrunePath);
  process.env.PATH = `${tsPruneDir}${path.delimiter}${process.env.PATH || ''}`;
  if (!process.env.TS_PRUNE_PATH) {
    process.env.TS_PRUNE_PATH = tsPrunePath;
  }
}

// Run ESLint command
const eslintProcess = spawnSync(
  eslintBin.includes(path.sep) ? eslintBin : 'npx',
  eslintBin.includes(path.sep) ? [
    '.',
    '--ext', '.ts,.tsx',
    '--quiet',
    '--rule', 'ts-prune/unused-exports:error',
    '--format', 'json'
  ] : [
    'eslint',
    '.',
    '--ext', '.ts,.tsx',
    '--quiet',
    '--rule', 'ts-prune/unused-exports:error',
    '--format', 'json'
  ],
  {
    encoding: 'utf8',
    shell: true,
    env: { ...process.env } // Ensure environment variables are passed
  }
);

if (eslintProcess.error) {
  console.error(chalk.red(`Error running ESLint: ${eslintProcess.error.message}`));
  process.exit(1);
}

try {
  // Parse the JSON output
  const results = JSON.parse(eslintProcess.stdout || '[]');

  // Group by files
  interface FileInfo {
    path: string;
    unused: Array<{ name: string; line: number }>;
  }

  interface FileGroups {
    [fileName: string]: FileInfo;
  }

  interface ESLintMessage {
    ruleId: string;
    message: string;
    line: number;
  }

  interface ESLintResult {
    filePath: string;
    messages: ESLintMessage[];
  }

  const fileGroups: FileGroups = {};
  let totalUnused = 0;

  results.forEach((result: ESLintResult) => {
    if (result.messages && result.messages.length > 0) {
      const filePath = result.filePath;
      const fileName = filePath.split('/').pop() || '';

      if (!fileGroups[fileName]) {
        fileGroups[fileName] = {
          path: filePath,
          unused: []
        };
      }

      result.messages.forEach((msg: ESLintMessage) => {
        if (msg.ruleId === 'ts-prune/unused-exports') {
          // Extract the export name from the message
          const exportMatch = msg.message.match(/\'([^']+)\'/);
          const exportName = exportMatch ? exportMatch[1] : 'unknown';

          fileGroups[fileName].unused.push({
            name: exportName,
            line: msg.line
          });
          totalUnused++;
        }
      });
    }
  });

  // Display results in a clean format
  const fileNames = Object.keys(fileGroups);
  if (fileNames.length === 0) {
    console.log(chalk.green('✨ No unused exports found! Your code is optimized.'));
  } else {
    console.log(chalk.yellow(`Found ${totalUnused} unused exports in ${fileNames.length} files:\n`));

    fileNames.forEach((fileName: string) => {
      const file = fileGroups[fileName];
      console.log(chalk.cyan(`📄 ${fileName}`));

      file.unused.forEach((item: { name: string; line: number }) => {
        console.log(chalk.yellow(`   • Line ${item.line}: ${chalk.bold(item.name)}`));
      });

      console.log(''); // Add spacing between files
    });

    console.log(chalk.yellow('These exports can be safely removed or used somewhere to improve code quality.'));
    process.exit(1); // Exit with error code for CI integration
  }
} catch (error) {
  console.error(chalk.red(`Error parsing ESLint output: ${error instanceof Error ? error.message : String(error)}`));
  if (eslintProcess.stdout) {
    console.error('Raw output:', eslintProcess.stdout);
  }
  process.exit(1);
}