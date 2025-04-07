# Changelog

All notable changes to this project will be documented in this file.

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