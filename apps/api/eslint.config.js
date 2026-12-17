import node from '@repo/eslint-config/node';
import { defineConfig } from 'eslint/config';

export default defineConfig(
  ...node,
  { ignores: ['src/generated/**'] },
  {
    languageOptions: {
      parserOptions: { emitDecoratorMetadata: true, experimentalDecorators: true },
    },
  },
  {
    files: ['test/setup-env.ts', 'prisma/**/*.ts', 'prisma.config.ts'],
    rules: { 'no-restricted-properties': 'off', 'no-console': 'off' },
  },
);
