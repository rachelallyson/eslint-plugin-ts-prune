import { Rule } from 'eslint';
import path from 'path';
import fs from 'fs';
import { loadTsPruneResults, getUnusedExportsForFile, isEntryPoint, shouldIgnoreExport } from '../utils.js';

interface RuleOptions {
  ignorePatterns?: string[];
  tsConfigPath?: string;
  ignoreUsedInModule?: boolean;
  disableInternalScanner?: boolean;
  disableVscodeAstFallback?: boolean;
}

// Disable debug output in production
const DEBUG = process.env.TS_PRUNE_DEBUG === 'true';

// Simple logging that can be disabled
function log(message: string): void {
  if (DEBUG) {
    console.log(`[ts-prune-rule] ${message}`);
  }
}

// Error logging - always show errors
function logError(message: string): void {
  console.error(`[ts-prune-rule] ${message}`);
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Detect unused exports using ts-prune',
      category: 'Best Practices',
      recommended: true,
    },
    fixable: undefined,
    schema: [
      {
        type: 'object',
        properties: {
          ignorePatterns: {
            type: 'array',
            items: { type: 'string' }
          },
          tsConfigPath: {
            type: 'string'
          },
          ignoreUsedInModule: {
            type: 'boolean'
          },
          disableInternalScanner: {
            type: 'boolean',
            description: 'Disable the internal fallback scanner and only use ts-prune. Not recommended for VSCode integration.'
          },
          disableVscodeAstFallback: {
            type: 'boolean',
            description: 'Disable the VSCode-specific AST fallback detection. Use with disableInternalScanner to prevent all unused export checks.'
          }
        },
        additionalProperties: false
      }
    ],
  },
  create(context) {
    // Initialize once per run
    const options = context.options[0] || {};

    // Get tsconfig path
    const cwd = process.cwd();
    const filePath = context.getFilename();
    const fileDir = path.dirname(filePath);

    // Determine appropriate tsconfig to use
    let tsConfigPath = options.tsConfigPath;

    // If no explicit tsconfig path is provided, try to find one
    if (!tsConfigPath) {
      // First check for tsconfig.json in the current directory
      const fileRelativeTsConfig = path.join(fileDir, 'tsconfig.json');
      const cwdTsConfig = path.join(cwd, 'tsconfig.json');

      // Prefer the closest one to the current file
      if (fs.existsSync(fileRelativeTsConfig)) {
        tsConfigPath = fileRelativeTsConfig;
      } else if (fs.existsSync(cwdTsConfig)) {
        tsConfigPath = cwdTsConfig;
      }
    }

    // Load ts-prune results once - with our improved caching,
    // subsequent calls will use the cached data
    loadTsPruneResults(tsConfigPath, { disableInternalScanner: options.disableInternalScanner });

    return {
      Program(node) {
        // Only process .ts and .tsx files
        const filename = context.getFilename();
        if (!filename.endsWith('.ts') && !filename.endsWith('.tsx')) {
          return;
        }

        try {
          const projectRoot = process.cwd();
          let relativeFilePath = path.relative(projectRoot, filename);

          // VSCode might use absolute paths, so normalize to relative paths
          // This ensures we match the same path format used by ts-prune
          if (path.isAbsolute(relativeFilePath)) {
            // If we still have an absolute path, try using the filename
            relativeFilePath = path.basename(filename);
          }

          // Skip files that match ignore patterns
          if (options.ignorePatterns && shouldIgnoreFile(relativeFilePath, options.ignorePatterns)) {
            return;
          }

          // Check if the file exports anything
          if (!hasExports(node)) {
            return;
          }

          // Get unused exports from ts-prune
          const unusedExports = getUnusedExportsForFile(relativeFilePath);
          if (DEBUG) log(`Found ${unusedExports.length} unused exports for file: ${relativeFilePath}`);

          // If running inside VSCode and ts-prune didn't find anything,
          // use our AST-based export detection as a fallback
          if (unusedExports.length === 0 && process.env.VSCODE_PID && !options.disableVscodeAstFallback) {
            if (DEBUG) log('Using AST-based fallback detection for VSCode');
            const exports = getExports(node);
            if (DEBUG) log(`Found ${exports.length} exports via AST`);

            // For VSCode integration, treat all exports as unused
            // This is a workaround for the case where ts-prune fails to detect correctly in IDEs
            for (const exp of exports) {
              // Skip default exports for Next.js specific files and entry points
              if (shouldIgnoreExport(relativeFilePath, exp.name)) {
                continue;
              }

              context.report({
                node: exp.node,
                message: `Potentially unused export: '${exp.name}' (detected by AST fallback)`
              });
            }
          } else {
            // Report the unused exports found by ts-prune
            for (const exp of unusedExports) {
              // Skip exports marked with "used in module" if configured to ignore them
              if (options.ignoreUsedInModule === true && exp.usage === "used in module") {
                continue;
              }

              // Skip default exports for Next.js specific files
              if (shouldIgnoreExport(relativeFilePath, exp.name)) {
                continue;
              }

              // Get the export node to report on
              const exportNode = findExportNode(node, exp.name);

              if (exportNode) {
                context.report({
                  node: exportNode,
                  message: `Unused export: '${exp.name}'${exp.usage ? ` (${exp.usage})` : ''}`
                });
              } else {
                // Fallback to using line number if node not found
                context.report({
                  loc: {
                    line: exp.line,
                    column: 0
                  },
                  message: `Unused export: '${exp.name}'${exp.usage ? ` (${exp.usage})` : ''}`
                });
              }
            }
          }
        } catch (error) {
          logError(`Error in ESLint rule: ${(error as Error).message}`);
        }
      }
    };
  }
};

// Helper functions
function shouldIgnoreFile(filePath: string, ignorePatterns: string[]): boolean {
  return ignorePatterns.some(pattern => {
    // Convert glob pattern to regex
    const regexPattern = pattern
      .replace(/\./g, '\\.')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');

    return new RegExp(regexPattern).test(filePath);
  });
}

function hasExports(node: any): boolean {
  return node.body.some((statement: any) =>
    statement.type === 'ExportDefaultDeclaration' ||
    statement.type === 'ExportNamedDeclaration'
  );
}

function getExports(node: any): Array<{ name: string, node: any }> {
  const exports: Array<{ name: string, node: any }> = [];

  for (const statement of node.body) {
    if (statement.type === 'ExportDefaultDeclaration') {
      exports.push({ name: 'default', node: statement });
    } else if (statement.type === 'ExportNamedDeclaration') {
      if (statement.declaration) {
        if (statement.declaration.type === 'VariableDeclaration') {
          statement.declaration.declarations.forEach((decl: any) => {
            if (decl.id.type === 'Identifier') {
              exports.push({ name: decl.id.name, node: decl });
            }
          });
        } else if (statement.declaration.type === 'FunctionDeclaration' && statement.declaration.id) {
          exports.push({ name: statement.declaration.id.name, node: statement.declaration });
        } else if (statement.declaration.type === 'ClassDeclaration' && statement.declaration.id) {
          exports.push({ name: statement.declaration.id.name, node: statement.declaration });
        }
      }

      if (statement.specifiers) {
        statement.specifiers.forEach((spec: any) => {
          if (spec.type === 'ExportSpecifier') {
            exports.push({ name: spec.exported.name, node: spec });
          }
        });
      }
    }
  }

  return exports;
}

function findExportNode(programNode: any, exportName: string): any {
  const exports = getExports(programNode);
  const found = exports.find(exp => exp.name === exportName);
  return found ? found.node : null;
}

export default rule;