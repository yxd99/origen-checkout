import { defineConfig } from 'eslint/config';
import globals from 'globals';

import base from './base.js';

export default defineConfig(
  ...base,
  {
    languageOptions: { globals: globals.node },
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message: 'Read configuration from the validated `env` object (src/config/env.ts).',
        },
      ],
    },
  },
  {
    files: ['**/config/env.ts'],
    rules: { 'no-restricted-properties': 'off' },
  },
);
