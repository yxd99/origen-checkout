import { execFileSync } from 'node:child_process';
import { cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { AssetHashType, DockerImage } from 'aws-cdk-lib';
import type { ISource } from 'aws-cdk-lib/aws-s3-deployment';
import { Source } from 'aws-cdk-lib/aws-s3-deployment';

import { buildEnv } from '../config/env';

const REPOSITORY_ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const WEB_ROOT = fileURLToPath(new URL('../../../web/', import.meta.url));

export const webBuild = (apiUrl: string): ISource =>
  Source.asset(WEB_ROOT, {
    assetHashType: AssetHashType.OUTPUT,
    bundling: {
      image: DockerImage.fromRegistry('scratch'),
      local: {
        tryBundle(outputDirectory) {
          execFileSync('pnpm', ['turbo', 'run', 'build', '--filter=@repo/web'], {
            cwd: REPOSITORY_ROOT,
            env: buildEnv({ VITE_API_URL: apiUrl }),
            stdio: ['ignore', process.stderr, process.stderr],
          });
          cpSync(`${WEB_ROOT}dist`, outputDirectory, { recursive: true });
          return true;
        },
      },
    },
  });
