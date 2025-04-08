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

// Disable debug output in production
const DEBUG = process.env.TS_PRUNE_DEBUG === 'true';

// Track if we've already run ts-prune for this ESLint session
let tsPruneHasRun = false;
const fileExportCache = new Map<string, Map<string, ExportInfo>>();
let tsPruneResultsCached = false;

// Simple logging that can be disabled
function log(message: string): void {
  if (DEBUG) {
    console.log(`[ts-prune] ${message}`);
  }
}

// Error logging - always show errors
function logError(message: string): void {
  console.error(`[ts-prune] ${message}`);
}

export function loadTsPruneResults(tsConfigPath?: string, options?: { disableInternalScanner?: boolean }): void {
  // If we've already run ts-prune for this session, don't run it again
  if (tsPruneHasRun && fileExportCache.size > 0) {
    return;
  }

  // Clear the cache only on the first run
  if (!tsPruneHasRun) {
    fileExportCache.clear();
    tsPruneResultsCached = false;
  }

  try {
    if (DEBUG) {
      log('Loading ts-prune results...');
      log(`tsConfigPath: ${tsConfigPath || 'not provided'}`);
      log(`disableInternalScanner: ${options?.disableInternalScanner || false}`);
      log(`Current working directory: ${process.cwd()}`);
    }

    // Early exit with empty results if scanner is disabled
    if (options?.disableInternalScanner) {
      if (DEBUG) log('Scanner disabled. No unused exports will be reported.');
      tsPruneResultsCached = true;
      tsPruneHasRun = true;
      return;
    }

    // Try with the simplest possible command to avoid path issues
    let command = 'npx ts-prune';

    // Only add project flag if it's explicitly set in options
    // Otherwise let ts-prune use the default tsconfig.json
    if (tsConfigPath) {
      // Use just the filename if in the current directory
      if (tsConfigPath.includes('/')) {
        const filename = path.basename(tsConfigPath);
        command += ` --project ${filename}`;
      } else {
        command += ` --project ${tsConfigPath}`;
      }
    }

    if (DEBUG) log(`Running command: ${command}`);

    try {
      // Execute ts-prune using npx
      if (DEBUG) log(`Command executed from: ${process.cwd()}`);

      const output = execSync(command, {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 10 * 1024 * 1024 // 10MB
      });

      if (output) {
        if (DEBUG) {
          log(`Output length: ${output.length} bytes`);
          log(`First 200 chars: ${output.substring(0, 200).replace(/\n/g, ' ')}`);
        }
        parseAndCacheOutput(output);
        if (DEBUG) log(`Successfully parsed output. Cache contains ${fileExportCache.size} files.`);
      } else {
        if (DEBUG) log('No output from ts-prune command');
      }
    } catch (execError) {
      logError(`Error executing ts-prune: ${execError instanceof Error ? execError.message : String(execError)}`);
      if (execError instanceof Error && (execError as any).stderr) {
        logError(`stderr: ${(execError as any).stderr.toString()}`);
      }
    }

    // Scan Next.js page files for imports
    scanNextJsPageImports();

    // Mark as cached even if there were errors
    tsPruneResultsCached = true;
    tsPruneHasRun = true;
  } catch (error) {
    logError(`Error in ts-prune analysis: ${error instanceof Error ? error.message : String(error)}`);
    tsPruneResultsCached = true;
    tsPruneHasRun = true;
  }
}

function parseAndCacheOutput(output: string): void {
  const lines = output.split('\n').filter(Boolean);
  if (DEBUG) log(`Parsing ${lines.length} lines of ts-prune output`);

  let parsedCount = 0;
  for (const line of lines) {
    // Skip lines that don't contain file information
    if (!line.includes(':')) continue;

    const match = line.match(/([^:]+):(\d+) - ([^ ]+)(?: \(([^)]+)\))?/);

    if (match) {
      parsedCount++;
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

  if (DEBUG) {
    log(`Successfully parsed ${parsedCount} unused exports`);
    log(`Cache now contains ${fileExportCache.size} files with unused exports`);
  }
}

// Get all exports for a file
export function getUnusedExportsForFile(filePath: string): ExportInfo[] {
  if (DEBUG) log(`Looking for unused exports in file: ${filePath}`);

  const fileExports = fileExportCache.get(filePath);
  if (!fileExports) {
    if (DEBUG) log(`No unused exports found for file: ${filePath}`);
    return [];
  }

  const exports = Array.from(fileExports.values());
  if (DEBUG) log(`Found ${exports.length} unused exports for file: ${filePath}`);
  return exports;
}

// Simple check to see if a file is an entry point
export function isEntryPoint(filePath: string): boolean {
  // Common entry point patterns
  const entryPointPatterns = [
    /index\.(ts|tsx)$/,        // Index files
    /^src\/index\.(ts|tsx)$/   // Common library entry point
  ];

  // Next.js specific patterns that should have their default exports ignored
  const nextJsSpecificFiles = [
    /page\.(ts|tsx)$/,         // Next.js page component
    /layout\.(ts|tsx)$/,       // Next.js layout component
    /route\.(ts|tsx)$/,        // Next.js route handlers
    /middleware\.(ts|tsx)$/,   // Next.js middleware
    /loading\.(ts|tsx)$/,      // Next.js loading state
    /error\.(ts|tsx)$/,        // Next.js error boundary
    /not-found\.(ts|tsx)$/,    // Next.js 404 page
    /next\.config\.(js|ts)$/,  // Next.js configuration
    /next-env\.d\.ts$/         // Next.js type definitions
  ];

  // Check if this is a common entry point pattern
  const isCommonEntryPoint = entryPointPatterns.some(pattern => pattern.test(filePath));

  // Check if this is a Next.js specific file
  const isNextJsSpecificFile = nextJsSpecificFiles.some(pattern => pattern.test(filePath));

  return isCommonEntryPoint || isNextJsSpecificFile;
}

// Check if a specific export from a file should be ignored
export function shouldIgnoreExport(filePath: string, exportName: string): boolean {
  // If it's imported by a Next.js page file, never treat it as unused
  if (isImportedByNextJsPage(exportName)) {
    return true;
  }

  // Only ignore default exports for conventional entry points
  if (exportName !== 'default') {
    return false;
  }

  // Common entry point patterns
  const entryPointPatterns = [
    /index\.(ts|tsx)$/,        // Index files
    /^src\/index\.(ts|tsx)$/   // Common library entry point
  ];

  // Next.js specific patterns that should have their default exports ignored
  const nextJsSpecificFiles = [
    /page\.(ts|tsx)$/,         // Next.js page component
    /layout\.(ts|tsx)$/,       // Next.js layout component
    /route\.(ts|tsx)$/,        // Next.js route handlers
    /middleware\.(ts|tsx)$/,   // Next.js middleware
    /loading\.(ts|tsx)$/,      // Next.js loading state
    /error\.(ts|tsx)$/,        // Next.js error boundary
    /not-found\.(ts|tsx)$/,    // Next.js 404 page
    /next\.config\.(js|ts)$/,  // Next.js configuration
  ];

  // Check if this is a common entry point pattern
  const isCommonEntryPoint = entryPointPatterns.some(pattern => pattern.test(filePath));

  // Check if this is a Next.js specific file
  const isNextJsSpecificFile = nextJsSpecificFiles.some(pattern => pattern.test(filePath));

  // Only default exports from entry points or Next.js files are ignored
  return isCommonEntryPoint || isNextJsSpecificFile;
}

export const PI = 3.14159;

export function multiply(a: number, b: number): number {
  return a * b;
}

export function divide(a: number, b: number): number {
  return a / b;
}

// Find imported symbols and source paths in a file
export function findImportsInFile(content: string): { symbols: Set<string>; sources: Set<string> } {
  const importedSymbols = new Set<string>();
  const importedSources = new Set<string>();
  const lines = content.split('\n');

  // Regex patterns for imports
  const importRegex = /import\s+(?:{([^}]+)}|([a-zA-Z0-9_$]+))\s+from\s+['"]([^'"]+)['"]/;
  const defaultImportRegex = /import\s+([a-zA-Z0-9_$]+)\s+from\s+['"]([^'"]+)['"]/;
  const importAllRegex = /import\s+\*\s+as\s+([a-zA-Z0-9_$]+)\s+from\s+['"]([^'"]+)['"]/;
  const dynamicImportRegex = /import\(['"]([^'"]+)['"]\)/;

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (trimmedLine.startsWith('//')) continue;

    // Find named imports: import { foo, bar as baz } from './module'
    const namedImportsMatch = trimmedLine.match(importRegex);
    if (namedImportsMatch) {
      // Store the source path
      if (namedImportsMatch[3]) {
        importedSources.add(namedImportsMatch[3]);
      }

      if (namedImportsMatch[1]) {
        // Named imports in braces
        const importList = namedImportsMatch[1].split(',');
        for (const imp of importList) {
          const trimmed = imp.trim();
          // Handle "as" aliases: "foo as bar" imports "foo"
          const asMatch = trimmed.match(/([a-zA-Z0-9_$]+)\s+as\s+([a-zA-Z0-9_$]+)/);
          if (asMatch) {
            importedSymbols.add(asMatch[1]);
          } else if (trimmed) {
            importedSymbols.add(trimmed);
          }
        }
      } else if (namedImportsMatch[2]) {
        // Default import
        importedSymbols.add(namedImportsMatch[2]);
        importedSymbols.add('default'); // Also mark 'default' as imported
      }
    }

    // Check for default imports: import foo from './module'
    const defaultMatch = trimmedLine.match(defaultImportRegex);
    if (defaultMatch) {
      if (defaultMatch[1]) {
        importedSymbols.add(defaultMatch[1]);
        importedSymbols.add('default'); // Always add 'default' for default imports
      }
      if (defaultMatch[2]) {
        importedSources.add(defaultMatch[2]);
      }
    }

    // Check for import * as name
    const importAllMatch = trimmedLine.match(importAllRegex);
    if (importAllMatch) {
      // For import * as name, we're importing everything, so we don't track specific symbols
      if (importAllMatch[2]) {
        importedSources.add(importAllMatch[2]);
      }
    }

    // Look for dynamic imports: const module = await import('./module')
    const dynamicImportMatch = trimmedLine.match(dynamicImportRegex);
    if (dynamicImportMatch && dynamicImportMatch[1]) {
      importedSources.add(dynamicImportMatch[1]);
    }
  }

  return { symbols: importedSymbols, sources: importedSources };
}

function scanDirectoryForExtensions(dir: string, extensions: string[], results: string[]): void {
  try {
    if (!fs.existsSync(dir)) {
      console.log(`Directory does not exist: ${dir}`);
      return;
    }

    console.log(`Scanning directory: ${dir}`);
    const files = fs.readdirSync(dir);
    const initialLength = results.length;

    for (const file of files) {
      const fullPath = path.join(dir, file);

      try {
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
          // Skip common excluded directories
          if (file !== 'node_modules' && file !== '.git' && file !== 'dist' &&
              file !== 'build' && !file.startsWith('.')) {
            scanDirectoryForExtensions(fullPath, extensions, results);
          } else {
            console.log(`Skipping directory: ${fullPath}`);
          }
        } else if (stat.isFile()) {
          // Check if file has one of the allowed extensions
          if (extensions.some(ext => file.endsWith(ext))) {
            console.log(`Found TypeScript file: ${fullPath}`);
            results.push(fullPath);
          } else {
            console.log(`Skipping file with non-matching extension: ${fullPath}`);
          }
        }
      } catch (fileError) {
        console.error(`Error accessing ${fullPath}: ${fileError instanceof Error ? fileError.message : String(fileError)}`);
      }
    }

    console.log(`Found ${results.length - initialLength} matching files in ${dir}`);
  } catch (dirError) {
    console.error(`Error reading directory ${dir}: ${dirError instanceof Error ? dirError.message : String(dirError)}`);
  }
}

// Check if the given file is a Next.js page file
export function isNextJsPageFile(filePath: string): boolean {
  const nextJsPagePatterns = [
    /page\.(ts|tsx)$/,       // Next.js page component
    /layout\.(ts|tsx)$/,     // Next.js layout component
    /route\.(ts|tsx)$/,      // Next.js API route
  ];

  return nextJsPagePatterns.some(pattern => pattern.test(filePath));
}

// Cache of imports found in Next.js page files
const pageImportsCache = new Map<string, Set<string>>();

// Scan Next.js page files to find imports
export function scanNextJsPageImports(rootDir: string = process.cwd()): void {
  if (DEBUG) log('Scanning Next.js page files for imports...');

  try {
    // Find all page files
    const pageFiles: string[] = [];
    scanDirectoryForNextJsPages(rootDir, pageFiles);

    if (DEBUG) log(`Found ${pageFiles.length} Next.js page files to scan for imports`);

    // Process each page file to extract imports
    for (const pagePath of pageFiles) {
      try {
        const content = fs.readFileSync(pagePath, 'utf8');
        const { symbols } = findImportsInFile(content);

        // Store the imported symbols in the cache
        pageImportsCache.set(pagePath, symbols);
      } catch (error) {
        if (DEBUG) logError(`Error reading page file ${pagePath}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    if (DEBUG) log(`Completed scanning ${pageFiles.length} Next.js page files for imports`);
  } catch (error) {
    logError(`Error scanning Next.js page imports: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// Search for Next.js page files
function scanDirectoryForNextJsPages(dir: string, results: string[]): void {
  try {
    if (!fs.existsSync(dir)) {
      return;
    }

    const files = fs.readdirSync(dir);

    for (const file of files) {
      const fullPath = path.join(dir, file);

      try {
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
          // Skip common excluded directories
          if (file !== 'node_modules' && file !== '.git' && file !== 'dist' &&
              file !== 'build' && !file.startsWith('.')) {
            scanDirectoryForNextJsPages(fullPath, results);
          }
        } else if (stat.isFile()) {
          // Check if file is a Next.js page
          if (isNextJsPageFile(file)) {
            results.push(fullPath);
          }
        }
      } catch (fileError) {
        if (DEBUG) logError(`Error accessing ${fullPath}: ${fileError instanceof Error ? fileError.message : String(fileError)}`);
      }
    }
  } catch (dirError) {
    logError(`Error reading directory ${dir}: ${dirError instanceof Error ? dirError.message : String(dirError)}`);
  }
}

// Check if an export is imported by any Next.js page file
export function isImportedByNextJsPage(exportName: string): boolean {
  // Early return if cache is empty
  if (pageImportsCache.size === 0) {
    return false;
  }

  // Check if the export is imported by any page
  for (const importedSymbols of pageImportsCache.values()) {
    if (importedSymbols.has(exportName)) {
      return true;
    }
  }

  return false;
}