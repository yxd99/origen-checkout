import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/main.ts'],
  format: 'esm',
  platform: 'node',
  tsconfig: 'tsconfig.build.json',
  fixedExtension: false,
  sourcemap: true,
  clean: true,
});
