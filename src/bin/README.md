# Diagnostic Scripts

This directory contains diagnostic tools for troubleshooting ts-prune integration issues.

## Available Scripts

- **cli.js**: Main CLI tool for ts-prune-lint
- **diagnostics.js**: Comprehensive diagnostic tool that runs all checks
- **fix-tsconfig.js**: Fixes common syntax issues in tsconfig.json
- **test-paths.js**: Tests path resolution for tsconfig.json
- **test-direct.js**: Tests direct execution of ts-prune
- **fix-double-paths.js**: Diagnoses and helps fix path duplication issues

## Usage

These scripts are available as CLI commands after installing the plugin:

```bash
# Run comprehensive diagnostics
npx ts-prune-diagnostics

# Fix common tsconfig.json syntax errors
npx ts-prune-fix-tsconfig

# Test path resolution for tsconfig.json
npx ts-prune-test-paths

# Test direct execution of ts-prune
npx ts-prune-test-direct

# Fix path duplication issues
npx ts-prune-fix-paths
```

## Directory Structure

All diagnostic scripts are located in the `dist/bin` directory of the installed package.
This ensures they're accessible both when installed globally and locally.

## Development

When developing new diagnostic tools:

1. Create the script in `src/bin`
2. Add it to the `bin` section in package.json
3. Add a corresponding npm script to package.json
4. Update this README with a description of the new tool