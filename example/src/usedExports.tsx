// This export is used in index.ts
export function usedFunction() {
  return 'This function is imported elsewhere';
}

// This export is not used anywhere
export function unusedFunction() {
  return 'This function is never imported';
}

// This is a used class
export class UsedClass {
  private value: string;

  constructor(initialValue: string) {
    this.value = initialValue;
  }

  getValue(): string {
    return this.value;
  }
}

// This export will also be flagged as unused
export const UNUSED_CONSTANT = 42;

// This default export is used
export default function defaultExportedFunction() {
  return 'I am the default export';
}