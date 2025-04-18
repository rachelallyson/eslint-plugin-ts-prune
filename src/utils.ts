import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';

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

// Track resolved alias paths
const aliasMap = new Map<string, string>();
// Cache for import relationships (which file imports which exports)
const importRelationships = new Map<string, Set<string>>();
// Cache for JSX component usage (component name -> files where used)
const jsxUsageCache = new Map<string, Set<string>>();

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

// Find and parse tsconfig to extract path aliases
function extractPathAliases(rootDir: string = process.cwd()): void {
  try {
    // Use path.resolve instead of path.join to handle absolute paths correctly
    const tsconfigPath = path.isAbsolute(rootDir)
      ? path.join(rootDir, 'tsconfig.json')
      : path.resolve(process.cwd(), rootDir, 'tsconfig.json');

    if (DEBUG) log(`Looking for tsconfig at: ${tsconfigPath}`);

    if (fs.existsSync(tsconfigPath)) {
      const tsconfig = JSON.parse(fs.readFileSync(tsconfigPath, 'utf8'));
      const paths = tsconfig?.compilerOptions?.paths;

      if (paths && typeof paths === 'object') {
        for (const [alias, targets] of Object.entries(paths)) {
          if (Array.isArray(targets) && targets.length > 0) {
            // Remove trailing wildcards for mapping
            const cleanAlias = alias.replace(/\/\*$/, '');
            const cleanTarget = (targets[0] as string).replace(/\/\*$/, '');

            // Store in alias map - handle paths properly to prevent duplication
            const isRelativePath = cleanTarget.startsWith('./') || cleanTarget.startsWith('../');
            const resolvedPath = isRelativePath
              ? path.join(path.dirname(tsconfigPath), cleanTarget)
              : path.join(rootDir, cleanTarget);

            aliasMap.set(cleanAlias, resolvedPath);

            if (DEBUG) {
              log(`Found alias: ${cleanAlias} -> ${resolvedPath}`);
            }
          }
        }
      }
    } else if (DEBUG) {
      log(`Tsconfig not found at: ${tsconfigPath}`);
    }
  } catch (error) {
    logError(`Error extracting path aliases: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// Resolve a path that might use aliases
function resolveAliasedPath(importPath: string, fromFile: string, rootDir: string = process.cwd()): string[] {
  const possibleResolutions = [];

  // Check if this is an aliased import
  for (const [alias, target] of aliasMap.entries()) {
    if (importPath.startsWith(alias)) {
      // Don't use path.join for target as it might already be absolute
      const resolvedPath = path.isAbsolute(target)
        ? path.join(target, importPath.slice(alias.length))
        : path.join(rootDir, target, importPath.slice(alias.length));

      possibleResolutions.push(resolvedPath);

      // Also add with common extensions
      ['', '.ts', '.tsx', '.js', '.jsx'].forEach(ext => {
        possibleResolutions.push(`${resolvedPath}${ext}`);
        possibleResolutions.push(`${resolvedPath}/index${ext}`);
      });
    }
  }

  // Also try relative path resolution
  const fromDir = path.dirname(fromFile);

  // Handle the fromDir correctly - it might be absolute already
  const resolvedFromDir = path.isAbsolute(fromDir) ? fromDir : path.resolve(rootDir, fromDir);

  // Don't use path.join here if importPath is absolute
  const relativePath = path.isAbsolute(importPath)
    ? importPath
    : path.join(resolvedFromDir, importPath);

  possibleResolutions.push(relativePath);

  // Add with common extensions
  ['', '.ts', '.tsx', '.js', '.jsx'].forEach(ext => {
    possibleResolutions.push(`${relativePath}${ext}`);
    possibleResolutions.push(`${relativePath}/index${ext}`);
  });

  // Filter out paths that don't exist and eliminate duplicates
  return [...new Set(possibleResolutions.filter(p => fs.existsSync(p)))];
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

    // Extract path aliases from tsconfig.json
    extractPathAliases();

    // Early exit with empty results if scanner is disabled
    if (options?.disableInternalScanner) {
      if (DEBUG) log('Scanner disabled. No unused exports will be reported.');
      tsPruneResultsCached = true;
      tsPruneHasRun = true;
      return;
    }

    // Use direct path to ts-prune binary instead of npx
    // First check for environment variable that might be set by the CLI
    const tsPruneEnvPath = process.env.TS_PRUNE_PATH;
    // Then check for local binary path
    const tsPruneBinPath = path.join(process.cwd(), 'node_modules', '.bin', 'ts-prune');

    // Choose the best available command
    let command = '';
    if (tsPruneEnvPath && fs.existsSync(tsPruneEnvPath)) {
      command = tsPruneEnvPath;
      if (DEBUG) log(`Using ts-prune from environment: ${tsPruneEnvPath}`);
    } else if (fs.existsSync(tsPruneBinPath)) {
      command = tsPruneBinPath;
      if (DEBUG) log(`Using ts-prune from node_modules: ${tsPruneBinPath}`);
    } else {
      command = 'npx ts-prune';
      if (DEBUG) log('Using npx ts-prune as fallback');
    }

    // Only add project flag if it's explicitly set in options
    // Otherwise let ts-prune use the default tsconfig.json
    let configPath = '';
    if (tsConfigPath) {
      // Handle both absolute and relative paths correctly
      configPath = path.isAbsolute(tsConfigPath)
        ? tsConfigPath
        : path.resolve(process.cwd(), tsConfigPath);

      if (DEBUG) log(`Using tsconfig at: ${configPath}`);
    } else {
      // Use the default tsconfig.json in current directory
      configPath = path.resolve(process.cwd(), 'tsconfig.json');
      if (DEBUG) log(`Using default tsconfig at: ${configPath}`);
    }

    // Convert absolute path to relative or filename-only for ts-prune
    // This is critical to avoid the double-path issue in ts-prune
    let tsConfigArg = configPath;
    if (path.isAbsolute(configPath)) {
      // Check if it's in the current directory
      const currentDir = process.cwd();
      if (configPath.startsWith(currentDir)) {
        // Convert to a path relative to current directory
        tsConfigArg = path.relative(currentDir, configPath);
        // If empty, use current directory
        if (!tsConfigArg) {
          tsConfigArg = '.';
        } else if (!tsConfigArg.startsWith('./') && !tsConfigArg.startsWith('../')) {
          // Make it explicitly relative to current directory to avoid any confusion
          tsConfigArg = `./${tsConfigArg}`;
        }
      } else {
        if (DEBUG) log(`Warning: tsconfig is outside current directory: ${configPath}`);
      }
    }

    if (DEBUG) log(`Using tsconfig argument: ${tsConfigArg}`);

    if (DEBUG) log(`Running command: ${command}`);

    try {
      // Execute ts-prune using explicit node if available, otherwise direct command
      if (DEBUG) log(`Command executed from: ${process.cwd()}`);

      // Try to locate the node executable
      let nodeExecutable = process.env.NODE || process.execPath || 'node';
      if (DEBUG) log(`Using Node executable: ${nodeExecutable}`);

      let output;
      try {
        // For direct binary path execution, we need to explicitly use node
        if (command.startsWith('/') || command.includes('\\')) {
          if (DEBUG) log(`Running with node: ${nodeExecutable} ${command} --project ${tsConfigArg}`);

          // Use execSync with an array of arguments instead of a shell command string
          // This avoids shell parsing issues with paths containing special characters
          output = execSync(`"${nodeExecutable}" "${command}" --project "${tsConfigArg}"`, {
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'pipe'],
            maxBuffer: 10 * 1024 * 1024 // 10MB
          });
        } else {
          // Otherwise use the command as is (e.g., npx ts-prune)
          // Spawn directly without shell to avoid parsing issues
          const tsPruneProcess = require('child_process').spawnSync(command.split(' ')[0],
            [...command.split(' ').slice(1), '--project', tsConfigArg], {
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'pipe'],
            shell: false
          });

          if (tsPruneProcess.error) {
            throw tsPruneProcess.error;
          }

          if (tsPruneProcess.status !== 0) {
            throw new Error(`ts-prune exited with code ${tsPruneProcess.status}: ${tsPruneProcess.stderr}`);
          }

          output = tsPruneProcess.stdout;
        }
      } catch (execError) {
        // Fallback to using node directly with the ts-prune bin script
        try {
          const tsPrunePath = path.resolve(process.cwd(), 'node_modules/ts-prune/dist/bin/ts-prune.js');
          if (fs.existsSync(tsPrunePath)) {
            if (DEBUG) log(`Fallback: using direct Node execution of ${tsPrunePath}`);

            // Execute ts-prune.js directly with Node
            const directProcess = require('child_process').spawnSync(
              'node',
              [tsPrunePath, '--project', tsConfigArg],
              {
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'pipe'],
                shell: false
              }
            );

            if (directProcess.error) {
              throw directProcess.error;
            }

            output = directProcess.stdout;
          } else {
            throw new Error(`Could not find ts-prune script at ${tsPrunePath}`);
          }
        } catch (fallbackError) {
          // Re-throw the original error if fallback also fails
          throw execError;
        }
      }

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

    // Perform more comprehensive scanning
    const rootDir = process.cwd();
    // Find all source files and analyze them
    const sourceFiles: string[] = [];
    scanDirectoryForSourceFiles(rootDir, sourceFiles);

    // First pass: build the import relationships and JSX usage cache
    for (const file of sourceFiles) {
      try {
        analyzeSourceFile(file, rootDir);
      } catch (error) {
        if (DEBUG) {
          logError(`Error analyzing ${file}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    }

    // Second pass: process the relationships to determine actual usage
    processImportRelationships();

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

// Analyze a source file for imports, exports, and JSX usage
function analyzeSourceFile(filePath: string, rootDir: string): void {
  const content = fs.readFileSync(filePath, 'utf8');

  // Extract imports and build relationships
  const { imports, jsxComponents } = analyzeFileContent(content, filePath);

  // Store JSX component usage
  for (const component of jsxComponents) {
    let usageFiles = jsxUsageCache.get(component);
    if (!usageFiles) {
      usageFiles = new Set<string>();
      jsxUsageCache.set(component, usageFiles);
    }
    usageFiles.add(filePath);
  }

  // Process each import to build the import relationships
  for (const importInfo of imports) {
    const { source, symbols } = importInfo;

    // Try to resolve the actual file path from the import
    const resolvedPaths = resolveAliasedPath(source, filePath, rootDir);

    for (const resolvedPath of resolvedPaths) {
      let symbolSet = importRelationships.get(resolvedPath);
      if (!symbolSet) {
        symbolSet = new Set<string>();
        importRelationships.set(resolvedPath, symbolSet);
      }

      // Add all imported symbols to the relationship
      for (const symbol of symbols) {
        symbolSet.add(symbol);
      }
    }
  }
}

// More comprehensive analysis of file content
function analyzeFileContent(content: string, filePath: string): {
  imports: { source: string; symbols: string[] }[];
  jsxComponents: Set<string>;
} {
  const imports: { source: string; symbols: string[] }[] = [];
  const jsxComponents = new Set<string>();
  const lines = content.split('\n');

  // Regex patterns for imports
  const importRegex = /import\s+(?:{([^}]+)}|([a-zA-Z0-9_$]+))\s+from\s+['"]([^'"]+)['"]/;
  const defaultImportRegex = /import\s+([a-zA-Z0-9_$]+)\s+from\s+['"]([^'"]+)['"]/;
  const importAllRegex = /import\s+\*\s+as\s+([a-zA-Z0-9_$]+)\s+from\s+['"]([^'"]+)['"]/;
  const dynamicImportRegex = /import\(['"]([^'"]+)['"]\)/;

  // Regex for JSX component usage (simplified, in real code this would be more robust with an AST parser)
  const jsxOpeningTagRegex = /<([A-Z][a-zA-Z0-9_$]*)/g;
  const jsxSelfClosingTagRegex = /<([A-Z][a-zA-Z0-9_$]*)\s*\/>/g;

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (trimmedLine.startsWith('//')) continue;

    // Find named imports: import { foo, bar as baz } from './module'
    const namedImportsMatch = trimmedLine.match(importRegex);
    if (namedImportsMatch) {
      // Get the source path
      const source = namedImportsMatch[3];
      const symbols: string[] = [];

      if (namedImportsMatch[1]) {
        // Named imports in braces
        const importList = namedImportsMatch[1].split(',');
        for (const imp of importList) {
          const trimmed = imp.trim();
          // Handle "as" aliases: "foo as bar" imports "foo"
          const asMatch = trimmed.match(/([a-zA-Z0-9_$]+)\s+as\s+([a-zA-Z0-9_$]+)/);
          if (asMatch) {
            symbols.push(asMatch[1]);
          } else if (trimmed) {
            symbols.push(trimmed);
          }
        }
      } else if (namedImportsMatch[2]) {
        // Default import
        symbols.push(namedImportsMatch[2]);
        symbols.push('default');
      }

      imports.push({ source, symbols });
    }

    // Check for default imports: import foo from './module'
    const defaultMatch = trimmedLine.match(defaultImportRegex);
    if (defaultMatch) {
      const source = defaultMatch[2];
      const symbols = [defaultMatch[1], 'default'];
      imports.push({ source, symbols });
    }

    // Check for import * as name
    const importAllMatch = trimmedLine.match(importAllRegex);
    if (importAllMatch) {
      const source = importAllMatch[2];
      // For import * as name, add a special marker
      imports.push({ source, symbols: ['*'] });
    }

    // Look for dynamic imports
    const dynamicImportMatch = trimmedLine.match(dynamicImportRegex);
    if (dynamicImportMatch) {
      imports.push({ source: dynamicImportMatch[1], symbols: ['*'] });
    }

    // Look for JSX component usage
    let jsxMatch;
    const jsxRegex1 = new RegExp(jsxOpeningTagRegex);
    while ((jsxMatch = jsxRegex1.exec(line)) !== null) {
      jsxComponents.add(jsxMatch[1]);
    }

    const jsxRegex2 = new RegExp(jsxSelfClosingTagRegex);
    while ((jsxMatch = jsxRegex2.exec(line)) !== null) {
      jsxComponents.add(jsxMatch[1]);
    }
  }

  return { imports, jsxComponents };
}

// Process the import relationships to mark exports as used
function processImportRelationships(): void {
  if (DEBUG) {
    log(`Processing import relationships for ${importRelationships.size} files`);
    log(`Found JSX usage for ${jsxUsageCache.size} components`);
  }

  // First create a reverse map from JSX component names to export files
  const componentToFiles = new Map<string, string[]>();

  for (const [filePath, exportsMap] of fileExportCache.entries()) {
    for (const exportInfo of exportsMap.values()) {
      // Check if this export matches a JSX component name that's used
      if (jsxUsageCache.has(exportInfo.name)) {
        let files = componentToFiles.get(exportInfo.name);
        if (!files) {
          files = [];
          componentToFiles.set(exportInfo.name, files);
        }
        files.push(filePath);
      }
    }
  }

  if (DEBUG) {
    log(`Mapped ${componentToFiles.size} component names to their export files`);
  }

  // For each file in our import relationships
  for (const [filePath, symbols] of importRelationships.entries()) {
    const exportsMap = fileExportCache.get(filePath);
    if (!exportsMap) continue;

    // Check each export against the imported symbols
    const exportsToRemove: string[] = [];

    for (const [exportName, exportInfo] of exportsMap.entries()) {
      // If this export is imported somewhere, or is a wildcard import
      if (symbols.has(exportName) || symbols.has('*')) {
        exportsToRemove.push(exportName);
      }

      // Also check if this export is a JSX component used somewhere
      if (jsxUsageCache.has(exportName)) {
        exportsToRemove.push(exportName);
      }
    }

    // Remove exports that are used
    for (const exportName of exportsToRemove) {
      exportsMap.delete(exportName);
    }

    if (exportsToRemove.length > 0 && DEBUG) {
      log(`Removed ${exportsToRemove.length} used exports from ${filePath}`);
    }
  }

  // Now also check for exports that might be used as JSX components
  for (const [componentName, files] of componentToFiles.entries()) {
    for (const filePath of files) {
      const exportsMap = fileExportCache.get(filePath);
      if (exportsMap && exportsMap.has(componentName)) {
        if (DEBUG) {
          log(`Removing ${componentName} from ${filePath} due to JSX usage`);
        }
        exportsMap.delete(componentName);
      }
    }
  }
}

// Get all exports for a file
export function getUnusedExportsForFile(filePath: string): ExportInfo[] {
  if (DEBUG) log(`Looking for unused exports in file: ${filePath}`);

  // Skip checking files that match certain patterns
  if (shouldIgnoreFile(filePath)) {
    return [];
  }

  const fileExports = fileExportCache.get(filePath);
  if (!fileExports) {
    if (DEBUG) log(`No unused exports found for file: ${filePath}`);
    return [];
  }

  const exports = Array.from(fileExports.values());
  if (DEBUG) log(`Found ${exports.length} unused exports for file: ${filePath}`);
  return exports;
}

// Check if a file should be ignored entirely
function shouldIgnoreFile(filePath: string): boolean {
  // Common file patterns to ignore
  const ignorePatterns = [
    /\/node_modules\//,
    /\.d\.ts$/,
    /test\.tsx?$/,
    /__tests__\//,
    /\/tests\//,
    /\.stories\./,
    /\.test\./,
    /\.spec\./,
  ];

  return ignorePatterns.some(pattern => pattern.test(filePath));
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
  // Special handling for Next.js files and JSX components
  if (exportName === 'default' && isEntryPoint(filePath)) {
    return true;
  }

  // For non-default exports, handle Next.js page-specific exports
  const nextJsSpecialExports = {
    'generateStaticParams': /page\.(ts|tsx)$/,
    'generateMetadata': /page\.(ts|tsx)$/,
    'metadata': /layout\.(ts|tsx)$/,
    'GET': /route\.(ts|tsx)$/,
    'POST': /route\.(ts|tsx)$/,
    'PUT': /route\.(ts|tsx)$/,
    'DELETE': /route\.(ts|tsx)$/,
    'PATCH': /route\.(ts|tsx)$/,
  };

  // If this export is a special Next.js function in the right file type
  if (exportName in nextJsSpecialExports) {
    const pattern = nextJsSpecialExports[exportName as keyof typeof nextJsSpecialExports];
    if (pattern.test(filePath)) {
      return true;
    }
  }

  return false;
}

// Search for all source files
function scanDirectoryForSourceFiles(dir: string, results: string[]): void {
  try {
    // Ensure dir is an absolute path
    const absoluteDir = path.isAbsolute(dir) ? dir : path.resolve(process.cwd(), dir);

    if (DEBUG) log(`Scanning directory: ${absoluteDir}`);

    if (!fs.existsSync(absoluteDir)) {
      if (DEBUG) log(`Directory does not exist: ${absoluteDir}`);
      return;
    }

    const files = fs.readdirSync(absoluteDir);

    for (const file of files) {
      const fullPath = path.join(absoluteDir, file);

      try {
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
          // Skip common excluded directories
          if (file !== 'node_modules' && file !== '.git' && file !== 'dist' &&
              file !== 'build' && !file.startsWith('.')) {
            scanDirectoryForSourceFiles(fullPath, results);
          }
        } else if (stat.isFile()) {
          // Check if file is a source file
          if (file.endsWith('.ts') || file.endsWith('.tsx') ||
              file.endsWith('.js') || file.endsWith('.jsx')) {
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