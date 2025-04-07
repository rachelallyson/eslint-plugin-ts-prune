// This is an entry point file, which the rule should ignore
import { usedFunction } from './usedExports.js';
import { usedType } from '../types/types.js';

// This shows a used export being imported
console.log(usedFunction());

// This demonstrates importing a type
const data: usedType = { id: 1, name: 'test' };
console.log(data);

// This exports the main functionality
export function main() {
  console.log('Main application started');
  return usedFunction();
}