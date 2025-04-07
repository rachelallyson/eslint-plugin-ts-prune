# ESLint TS-Prune Test Project

This project demonstrates the various error scenarios that can be detected by the `eslint-plugin-ts-prune` package.

## Features Demonstrated

1. **Unused exports in regular TypeScript files**
   - File: `src/usedExports.ts`
   - Shows both used and unused exports

2. **Unused type exports**
   - File: `types/types.ts`
   - Shows both used and unused type exports
   - Note: Types folder is ignored in the ESLint config

3. **Re-exports and exports used only in module**
   - File: `src/reExports.ts`
   - Shows re-exports and internally used exports (marked with "used in module")

4. **Dynamic exports and different export patterns**
   - File: `src/dynamicExports.ts`
   - Demonstrates various ways to export and how they're detected

## Running TS-Prune

You can run ts-prune directly to see the unused exports:

```sh
npm install
npm run prune
```

Output will show each unused export, with those that are used only within their module marked with "(used in module)".

## Running ESLint with Flat Config

This project uses ESLint's new flat config format:

```sh
npm install
npm run lint
```

## Example Output from TS-Prune

```
src/dynamicExports.ts:2 - namedFunction
src/dynamicExports.ts:7 - var1
src/dynamicExports.ts:7 - var2
src/dynamicExports.ts:10 - ExportedClass
src/reExports.ts:7 - internallyUsedFunction (used in module)
src/reExports.ts:12 - wrapper
src/reExports.ts:4 - RenamedType
src/reExports.ts:17 - config (used in module)
src/usedExports.ts:7 - unusedFunction
src/usedExports.ts:25 - UNUSED_CONSTANT
```

## ESLint Flat Configuration

The configuration in `eslint.config.js` shows how to set up the plugin with the new ESLint flat config format:

- ESLint 8.21.0+ flat config format
- Direct plugin imports instead of string names
- Config split into logical sections
- TS-Prune options configured in rules section