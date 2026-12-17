import { describe, expect, it } from '@jest/globals';

import { EnvValidationError, loadEnv } from '../env';

const required = {
  CORS_ORIGINS: 'http://localhost:5173',
  DATABASE_URL: 'postgresql://payments:payments@localhost:5432/payments',
  GATEWAY_BASE_URL: 'https://sandbox.gateway.test/v1',
  GATEWAY_PUBLIC_KEY: 'pub_test_key',
  GATEWAY_PRIVATE_KEY: 'prv_test_key',
  GATEWAY_INTEGRITY_SECRET: 'test_integrity_secret',
  GATEWAY_EVENTS_SECRET: 'test_events_secret',
  TRANSACTION_ACCESS_SECRET: 'test_transaction_access_secret_0123456789',
};

describe('loadEnv', () => {
  it('applies defaults for optional variables', () => {
    const env = loadEnv(required);

    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      THROTTLE_TTL_MS: 60_000,
      THROTTLE_LIMIT: 60,
      SWAGGER_ENABLED: true,
    });
  });

  it('parses a comma separated list of origins', () => {
    const env = loadEnv({
      ...required,
      CORS_ORIGINS: 'https://a.example.com, https://b.example.com',
    });

    expect(env.CORS_ORIGINS).toEqual(['https://a.example.com', 'https://b.example.com']);
  });

  it('coerces numeric and boolean strings', () => {
    const env = loadEnv({ ...required, PORT: '8080', SWAGGER_ENABLED: 'false' });

    expect(env.PORT).toBe(8080);
    expect(env.SWAGGER_ENABLED).toBe(false);
  });

  it('treats empty monitoring variables as not configured', () => {
    const env = loadEnv({ ...required, SENTRY_DSN: '', SENTRY_RELEASE: '' });

    expect(env.SENTRY_DSN).toBeUndefined();
    expect(env.SENTRY_RELEASE).toBeUndefined();
  });

  it('returns a frozen object', () => {
    expect(Object.isFrozen(loadEnv(required))).toBe(true);
  });

  it('ignores variables that are not declared in the schema', () => {
    const env = loadEnv({ ...required, AWS_SECRET: 'should-not-leak' });

    expect(env).not.toHaveProperty('AWS_SECRET');
  });

  it('fails listing every missing or invalid variable', () => {
    expect(() => loadEnv({ PORT: 'abc', SWAGGER_ENABLED: 'yes' })).toThrow(EnvValidationError);

    try {
      loadEnv({ PORT: 'abc', SWAGGER_ENABLED: 'yes' });
    } catch (error) {
      const { message } = error as EnvValidationError;
      expect(message).toContain('CORS_ORIGINS');
      expect(message).toContain('PORT');
      expect(message).toContain('SWAGGER_ENABLED');
    }
  });

  it('rejects an origin that is not a URL', () => {
    expect(() => loadEnv({ ...required, CORS_ORIGINS: 'localhost' })).toThrow(EnvValidationError);
  });
});

describe('DATABASE_URL', () => {
  it('is required and must use the postgresql scheme', () => {
    expect(() => loadEnv({ CORS_ORIGINS: required.CORS_ORIGINS })).toThrow(/DATABASE_URL/);
    expect(() => loadEnv({ ...required, DATABASE_URL: 'mysql://localhost/db' })).toThrow(
      /DATABASE_URL/,
    );
  });
});

describe('payment gateway settings', () => {
  it('requires the keys with their expected prefixes', () => {
    expect(() => loadEnv({ ...required, GATEWAY_PUBLIC_KEY: 'prv_wrong' })).toThrow(
      /GATEWAY_PUBLIC_KEY/,
    );
    expect(() => loadEnv({ ...required, GATEWAY_PRIVATE_KEY: undefined })).toThrow(
      /GATEWAY_PRIVATE_KEY/,
    );
  });

  it('requires a transaction access secret of at least 32 characters', () => {
    expect(() => loadEnv({ ...required, TRANSACTION_ACCESS_SECRET: undefined })).toThrow(
      /TRANSACTION_ACCESS_SECRET/,
    );
    expect(() => loadEnv({ ...required, TRANSACTION_ACCESS_SECRET: 'too-short' })).toThrow(
      /TRANSACTION_ACCESS_SECRET/,
    );
  });

  it('defaults the checkout fees', () => {
    expect(loadEnv(required)).toMatchObject({
      BASE_FEE_IN_CENTS: 200_000,
      DELIVERY_FEE_IN_CENTS: 1_000_000,
      GATEWAY_TIMEOUT_MS: 10_000,
      RECONCILE_INTERVAL_MS: 60_000,
    });
  });
});
