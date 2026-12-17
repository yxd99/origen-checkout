import { readFileSync } from 'node:fs';

const SCRIPT = new URL('./deploy-api.sh', import.meta.url);

export const deployCommands = (variables: Record<string, string>): string[] => [
  '#!/bin/bash',
  ...Object.entries(variables).map(([name, value]) => `export ${name}='${value}'`),
  ...readFileSync(SCRIPT, 'utf8').trimEnd().split('\n'),
];
