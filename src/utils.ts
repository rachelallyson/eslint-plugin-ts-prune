import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import type { ExecSyncOptionsWithStringEncoding } from 'child_process';

export interface ExportInfo {
  filePath: string;
  line: number;
  name: string;
  usage?: string;
}

// Key is the file path, value is a map of export name to export info
const fileExportCache = new Map<string, Map<string, ExportInfo>>();
let tsPruneResultsCached = false;

export function loadTsPruneResults(tsConfigPath?: string): void {
  if (tsPruneResultsCached) {
    return;
  }

  try {
    // Construct ts-prune command
    let command = 'npx ts-prune';

    // Add tsconfig path if provided
    if (tsConfigPath) {
      const configPath = path.resolve(process.cwd(), tsConfigPath);
      if (fs.existsSync(configPath)) {
        command += ` --project ${configPath}`;
      } else {
        console.error(`TypeScript config file not found: ${tsConfigPath}`);
        return;
      }
    }

    const execOptions: ExecSyncOptionsWithStringEncoding = { encoding: 'utf8' };
    const output = execSync(command, execOptions);

    // Parse the output and populate the cache
    parseAndCacheOutput(output);
    tsPruneResultsCached = true;
  } catch (error) {
    console.error(`Error running ts-prune: ${(error as Error).message}`);
  }
}

function parseAndCacheOutput(output: string): void {
  const lines = output.split('\n').filter(Boolean);

  for (const line of lines) {
    // Skip lines that don't contain file information
    if (!line.includes(':')) continue;

    const match = line.match(/([^:]+):(\d+) - ([^ ]+)(?: \(([^)]+)\))?/);

    if (match) {
      const filePath = match[1];
      const lineNumber = parseInt(match[2], 10);
      const exportName = match[3];
      const usage = match[4] || '';

      // Get the export map for this file
      let fileExports = fileExportCache.get(filePath);
      if (!fileExports) {
        fileExports = new Map<string, ExportInfo>();
        fileExportCache.set(filePath, fileExports);
      }

      // Add the export info to the map
      fileExports.set(exportName, {
        filePath,
        line: lineNumber,
        name: exportName,
        usage
      });
    }
  }
}

// Get all exports for a file
export function getUnusedExportsForFile(filePath: string): ExportInfo[] {
  const fileExports = fileExportCache.get(filePath);
  if (!fileExports) {
    return [];
  }

  return Array.from(fileExports.values());
}

// Simple check to see if a file is an entry point
export function isEntryPoint(filePath: string): boolean {
  // Common entry point patterns
  const entryPointPatterns = [
    /index\.(ts|tsx)$/,        // Index files
    /^pages\/.*\.(ts|tsx)$/,   // Next.js pages
    /^app\/.*\.(ts|tsx)$/,     // Next.js app router
    /^src\/index\.(ts|tsx)$/   // Common library entry point
  ];

  return entryPointPatterns.some(pattern => pattern.test(filePath));
}

export const PI = 3.14159;

export function multiply(a: number, b: number): number {
  return a * b;
}

export function divide(a: number, b: number): number {
  return a / b;
}