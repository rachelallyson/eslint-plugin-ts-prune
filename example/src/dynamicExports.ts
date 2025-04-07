// Named function declaration export (unused)
export function namedFunction() {
  return 'Named function export';
}

// Multiple variable declarations in one export (unused)
export const var1 = 'value1', var2 = 'value2';

// Class export (unused)
export class ExportedClass {
  static staticMethod() {
    return 'Static method';
  }

  instanceMethod() {
    return 'Instance method';
  }
}

// Create variables first, then export using export specifiers
const localVar1 = 'Local variable 1';
const localVar2 = 'Local variable 2';
function localFunction() { return 'Local function'; }

// Export with different name (unused)
export {
  localVar1 as exportedVar1,
  localVar2 as exportedVar2,
  localFunction as exportedFunction
};

// Export with alias from another module (unused)
export { usedFunction as anotherName } from './usedExports.js';