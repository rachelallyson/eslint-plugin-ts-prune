import { Rule } from 'eslint';
import path from 'path';
import { loadTsPruneResults, getUnusedExportsForFile, isEntryPoint } from '../utils.js';

interface RuleOptions {
  ignorePatterns?: string[];
  tsConfigPath?: string;
  ignoreUsedInModule?: boolean;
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
          }
        },
        additionalProperties: false
      }
    ],
  },
  create(context) {
    // Initialize once per run
    const options = context.options[0] || {};
    loadTsPruneResults(options.tsConfigPath);

    return {
      Program(node) {
        // Only process .ts and .tsx files
        const filename = context.getFilename();
        if (!filename.endsWith('.ts') && !filename.endsWith('.tsx')) {
          return;
        }

        try {
          const projectRoot = process.cwd();
          const relativeFilePath = path.relative(projectRoot, filename);

          // Skip files that match ignore patterns
          if (options.ignorePatterns && shouldIgnoreFile(relativeFilePath, options.ignorePatterns)) {
            return;
          }

          // Skip entry points
          if (isEntryPoint(relativeFilePath)) {
            return;
          }

          // Check if the file exports anything
          if (!hasExports(node)) {
            return;
          }

          // Get unused exports for this file
          const unusedExports = getUnusedExportsForFile(relativeFilePath);

          for (const exp of unusedExports) {
            // Skip used in module exports if configured
            if (options.ignoreUsedInModule === true && exp.usage === 'used in module') {
              continue;
            }

            // Get the export node to report on
            const exportNode = findExportNode(node, exp.name);

            if (exportNode) {
              context.report({
                node: exportNode,
                message: `Unused export: '${exp.name}'`
              });
            } else {
              // Fallback to using line number if node not found
              context.report({
                loc: {
                  line: exp.line,
                  column: 0
                },
                message: `Unused export: '${exp.name}'`
              });
            }
          }
        } catch (error) {
          console.error(`Error in ESLint rule: ${(error as Error).message}`);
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