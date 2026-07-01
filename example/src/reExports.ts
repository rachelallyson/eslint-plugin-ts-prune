import { unusedType } from '../types/types.js';

// Re-export from types - this creates an unused export because this file isn't imported anywhere
export { unusedType as RenamedType };

// Export that is only used within this module
export function internallyUsedFunction() {
  return 'Used only in this module';
}

// This function uses the exported function above
export function wrapper() {
  return internallyUsedFunction() + ' via wrapper';
}

// Used only inside this module (by privateFunction below). ts-prune reports it
// as "used in module", so with `ignoreUsedInModule: true` it is NOT flagged.
export const config = {
  apiUrl: 'https://api.example.com',
  timeout: 30000
};

// Self-referential internal usage
function privateFunction() {
  // Uses an exported value inside the same file
  return config.timeout;
}