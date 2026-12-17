import base from '@repo/eslint-config/base';

export default [
  ...base,
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: { URL: 'readonly', fetch: 'readonly', console: 'readonly' } },
    rules: { 'no-console': 'off' },
  },
];
