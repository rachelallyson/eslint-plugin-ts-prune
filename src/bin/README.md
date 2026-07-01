# CLI Scripts

This directory contains the executable scripts shipped as bin commands.

## Available Scripts

- **cli.js** (`ts-prune-lint`): Main CLI tool that runs the unused-export check with formatted output
- **fix-tsconfig.js** (`ts-prune-fix-tsconfig`): Fixes common syntax issues in `tsconfig.json` (trailing commas, unquoted properties)

## Usage

These scripts are available as CLI commands after installing the plugin:

```bash
# Run the unused-export check
npx ts-prune-lint

# Fix common tsconfig.json syntax errors
npx ts-prune-fix-tsconfig
```

## Directory Structure

The scripts are compiled/copied into the `dist/bin` directory of the installed package,
so they're accessible whether the package is installed globally or locally.

## Development

When adding a new bin command:

1. Create the script in `src/bin`
2. Add it to the `bin` section in package.json
3. Update this README with a description of the new tool
