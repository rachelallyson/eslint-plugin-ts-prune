import unusedExportsRule from './rules/unused-exports.js';

const plugin = {
  rules: {
    'unused-exports': unusedExportsRule
  },
  configs: {
    recommended: {
      plugins: ['ts-prune'],
      rules: {
        'ts-prune/unused-exports': 'warn'
      }
    },
    strict: {
      plugins: ['ts-prune'],
      rules: {
        'ts-prune/unused-exports': 'error'
      }
    },
    all: {
      plugins: ['ts-prune'],
      rules: {
        'ts-prune/unused-exports': 'warn'
      }
    }
  }
};

export default plugin;