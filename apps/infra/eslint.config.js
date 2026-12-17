import node from '@repo/eslint-config/node';
import { defineConfig } from 'eslint/config';

export default defineConfig(...node, {
  ignores: ['cdk.out/**', 'coverage/**', 'src/stacks/spa-router.js'],
});
