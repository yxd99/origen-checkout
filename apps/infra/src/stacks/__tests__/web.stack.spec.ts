import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

import { beforeAll, describe, expect, it } from '@jest/globals';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { Source } from 'aws-cdk-lib/aws-s3-deployment';

import { rawConfig } from '../../../test/config';
import { loadConfig } from '../../config/env';
import { contentSecurityPolicy, WebStack } from '../web.stack';

describe('WebStack', () => {
  let template: Template;

  beforeAll(() => {
    const stack = new WebStack(new App({ outdir: `${tmpdir()}/payments-web-cdk` }), 'Web', {
      config: loadConfig(rawConfig),
      env: { region: 'us-east-1' },
      site: Source.data('index.html', '<!doctype html>'),
    });
    template = Template.fromStack(stack);
  });

  it('keeps the bucket private', () => {
    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
    });
    template.resourceCountIs('AWS::CloudFront::OriginAccessControl', 1);
  });

  it('only lets the page call the API and the payment gateway', () => {
    template.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
      ResponseHeadersPolicyConfig: {
        SecurityHeadersConfig: {
          ContentSecurityPolicy: {
            ContentSecurityPolicy: Match.stringLikeRegexp(
              "script-src 'self';.*connect-src https://api.example.com https://gateway.test;",
            ),
          },
        },
      },
    });
  });

  it('lets the page reach the monitoring service only when it is configured', () => {
    const config = loadConfig({
      ...rawConfig,
      WEB_SENTRY_DSN: 'https://public@errors.example.com/1',
    });

    expect(contentSecurityPolicy(config)).toContain(
      'connect-src https://api.example.com https://gateway.test https://errors.example.com;',
    );
  });

  it('caches only the hashed files', () => {
    const metadata = (include?: string[]) =>
      template.hasResourceProperties('Custom::CDKBucketDeployment', {
        SystemMetadata: {
          'cache-control': include
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=0, must-revalidate',
        },
        Include: include ?? Match.absent(),
      });

    metadata(['assets/*']);
    metadata();
  });
});

describe('SPA router', () => {
  const source = readFileSync(new URL('../spa-router.js', import.meta.url), 'utf8');
  const route = new Function('event', `${source}; return handler(event);`) as (event: {
    request: { uri: string };
  }) => { uri: string };

  it.each([
    ['/', '/index.html'],
    ['/compras', '/index.html'],
    ['/estado/0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9e01', '/index.html'],
    ['/assets/index-a1b2.js', '/assets/index-a1b2.js'],
    ['/favicon.svg', '/favicon.svg'],
  ])('serves %s from %s', (uri, expected) => {
    expect(route({ request: { uri } }).uri).toBe(expected);
  });
});
