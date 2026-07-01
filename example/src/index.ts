// Entry-point file. The rule ignores the *default* export of entry points,
// but NAMED exports (like `main` below) are still reported unless they're
// imported somewhere. Library authors who want their public API spared can add
// `ignorePatterns: ['**/index.ts']` to the rule options.
import defaultExportedFunction, { usedFunction, UsedClass } from './usedExports.js';
import { usedType } from '../types/types.js';

// These imports mark usedFunction, UsedClass, and the default export as USED,
// so ts-prune will not flag them in usedExports.tsx.
console.log(usedFunction());
console.log(new UsedClass('hello').getValue());
console.log(defaultExportedFunction());

// This demonstrates importing a type
const data: usedType = { id: 1, name: 'test' };
console.log(data);

// `main` is a named export that nothing imports, so it IS reported as unused
// even though this is an entry-point file.
export function main() {
  console.log('Main application started');
  return usedFunction();
}