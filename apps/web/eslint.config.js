import react from '@repo/eslint-config/react';
import globals from 'globals';

export default [
  ...react,
  { ignores: ['dist', 'coverage'] },
  {
    files: ['test/**/*.js', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
];
