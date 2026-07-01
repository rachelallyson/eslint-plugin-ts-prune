# Changelog

All notable changes to this project will be documented in this file.

## 1.2.0 (2026-07-01)

### Changed
- Published to the public npm registry as `@rachelallyson/eslint-plugin-ts-prune` (previously distributed via GitHub Packages).
- Trimmed the public CLI surface to the two supported commands: `ts-prune-lint` and `ts-prune-fix-tsconfig`. The internal debug/diagnostic commands (`ts-prune-diagnostics`, `ts-prune-test-paths`, `ts-prune-test-direct`, `ts-prune-fix-paths`) have been removed.
- Raised the minimum supported Node.js version to 18.

### Added
- Test suite using the Node.js built-in test runner (`npm test`), covering the entry-point/Next.js ignore logic, the plugin's exported surface, and an end-to-end integration test against the example project.
- Documentation of the entry-point export behavior and the `ignorePatterns` recipe for library public APIs.

## 1.0.0 (2024-04-07)

### Added
- Initial release of eslint-plugin-ts-prune
- Added `unused-exports` rule to detect unused TypeScript exports
- Added CLI tool `ts-prune-lint` for easy usage
- Support for ESLint flat config (v9+)
- Support for traditional ESLint config formats
- Configurable options:
  - `ignorePatterns`: ability to ignore files matching patterns
  - `tsConfigPath`: custom TypeScript config path
- Preset configurations:
  - `recommended`: Sets rule to 'warn'
  - `strict`: Sets rule to 'error'