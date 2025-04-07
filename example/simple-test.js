#!/usr/bin/env node

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import chalk from 'chalk';

console.log(chalk.bold('\nComparing ts-prune output with ESLint plugin results\n'));

// Run ts-prune directly
console.log(chalk.cyan('Running ts-prune directly:'));
try {
    const tsPruneOutput = execSync('./node_modules/.bin/ts-prune', { encoding: 'utf8' });
    console.log(tsPruneOutput);

    console.log(chalk.green(`Found ${tsPruneOutput.split('\n').filter(Boolean).length} potential unused exports using ts-prune directly`));
} catch (error) {
    console.error(chalk.red(`Error running ts-prune: ${error.message}`));
}

// Run the ESLint rule on a specific file
console.log(chalk.cyan('\nRunning ESLint with ts-prune plugin on usedExports.tsx:'));
try {
    // Run ESLint
    const eslintOutput = execSync(
        'npx eslint --config eslint.config.js --no-error-on-unmatched-pattern ./src/usedExports.tsx --format json',
        { encoding: 'utf8' }
    );

    console.log('Raw ESLint output:');
    console.log(eslintOutput);

    // Try to extract just the JSON part
    const jsonMatch = eslintOutput.match(/\[\s*\{.+\}\s*\]/s);
    if (jsonMatch) {
        try {
            const jsonPart = jsonMatch[0];
            console.log(chalk.green('Successfully extracted JSON part:'));
            console.log(jsonPart);

            const results = JSON.parse(jsonPart);
            const unusedExports = results.flatMap(result =>
                result.messages.filter(msg => msg.ruleId === 'ts-prune/unused-exports')
            );

            console.log(chalk.green(`Found ${unusedExports.length} unused exports using ESLint plugin`));

            if (unusedExports.length > 0) {
                unusedExports.forEach(msg => {
                    console.log(chalk.yellow(`Line ${msg.line}: ${msg.message}`));
                });
            } else {
                console.log(chalk.red('No unused exports detected by ESLint plugin, but ts-prune found some!'));
                console.log(chalk.yellow('This suggests there is an issue with the ESLint integration.'));
            }
        } catch (jsonError) {
            console.error(chalk.red(`Error parsing extracted JSON: ${jsonError.message}`));
        }
    } else {
        console.error(chalk.red('Could not extract JSON from ESLint output'));
    }
} catch (eslintError) {
    console.error(chalk.red(`Error running ESLint: ${eslintError.message}`));
}