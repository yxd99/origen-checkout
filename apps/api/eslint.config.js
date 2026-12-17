import node from '@repo/eslint-config/node';
import { defineConfig } from 'eslint/config';

export default defineConfig(...node, {
  files: ['test/setup-env.ts'],
  rules: { 'no-restricted-properties': 'off' },
});
