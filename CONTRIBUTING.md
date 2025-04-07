# Contributing to eslint-plugin-ts-prune

Thank you for considering contributing to this project! Here's how you can help.

## Development Setup

1. Fork and clone the repository
2. Install dependencies: `npm install`
3. Build the project: `npm run build`
4. Link for local testing: `npm link`

## Development Workflow

1. Create a branch for your changes
2. Make your changes
3. Run `npm run build` to build the project
4. Test your changes locally
5. Submit a pull request

## Testing Your Changes Locally

You can test your changes locally by:

1. Linking the package:
   ```bash
   # In this package directory
   npm link

   # In a test project
   npm link eslint-plugin-ts-prune
   ```

2. Add the plugin to your ESLint configuration:
   ```js
   // eslint.config.js (for flat config)
   import tsPrunePlugin from 'eslint-plugin-ts-prune';

   export default [
     {
       plugins: {
         'ts-prune': tsPrunePlugin
       },
       rules: {
         'ts-prune/unused-exports': 'warn'
       }
     }
   ];
   ```

3. Run ESLint or use the CLI:
   ```bash
   npx ts-prune-lint
   ```

## Pull Request Guidelines

- Ensure your code is properly formatted
- Update documentation if needed
- Add/update tests when possible
- Ensure all tests pass
- Follow the existing code style
- Keep PRs focused on a single issue

## Release Process

Only package maintainers can perform releases:

1. Update version in package.json
2. Update CHANGELOG.md
3. Commit changes with message "Bump version to x.x.x"
4. Create a git tag
5. Push changes and tag
6. Run `npm publish`

## License

By contributing, you agree that your contributions will be licensed under the project's MIT License.