import { describe, expect, it } from '@jest/globals';

import { EnvValidationError, loadEnv } from '../env.js';

const required = {
  CORS_ORIGINS: 'http://localhost:5173',
  DATABASE_URL: 'postgresql://payments:payments@localhost:5432/payments',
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
