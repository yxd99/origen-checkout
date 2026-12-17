import { describe, expect, it } from '@jest/globals';

import { rawConfig } from '../../../test/config';
import { buildEnv, loadConfig } from '../env';

describe('loadConfig', () => {
  it('accepts a complete configuration and applies the defaults', () => {
    expect(loadConfig(rawConfig)).toMatchObject({
      AVAILABILITY_ZONES: ['us-east-1a', 'us-east-1b'],
      PARAMETER_PATH: '/payments/production',
      MONTHLY_BUDGET_USD: 10,
    });
  });

  it.each([
    ['AVAILABILITY_ZONES', 'us-east-1a'],
    ['CERTIFICATE_ARN', 'arn:aws:acm:eu-west-1:000000000000:certificate/abc'],
    ['GATEWAY_BASE_URL', 'http://gateway.test/v1'],
    ['WEB_DOMAIN', 'https://shop.example.com'],
    ['MACHINE_IMAGE_ID', undefined],
    ['BUDGET_ALERT_EMAIL', 'not-an-email'],
    ['MONTHLY_BUDGET_USD', '0'],
    ['API_SENTRY_DSN', 'http://public@errors.example.com/1'],
    ['SENTRY_RELEASE', "a'b"],
    ['DEPLOY_REPOSITORY', 'owner/shop'],
    ['DEPLOY_REPOSITORY', 'owner@1/*'],
  ])('rejects an invalid %s', (name, value) => {
    expect(() => loadConfig({ ...rawConfig, [name]: value })).toThrow(name);
  });
});

describe('buildEnv', () => {
  it('adds the build variables to the current environment', () => {
    expect(buildEnv({ VITE_API_URL: 'https://api.example.com/api' })).toMatchObject({
      PATH: expect.any(String),
      VITE_API_URL: 'https://api.example.com/api',
    });
  });
});
