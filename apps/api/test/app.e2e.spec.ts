import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, afterEach, beforeAll, describe, expect, it } from '@jest/globals';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { Env } from '../src/config/env.js';
import { env, loadEnv } from '../src/config/env.js';

const baseConfig = {
  CORS_ORIGINS: 'http://localhost:5173',
  DATABASE_URL: 'postgresql://payments:payments@localhost:5432/payments',
  GATEWAY_BASE_URL: 'https://sandbox.gateway.test/v1',
  GATEWAY_PUBLIC_KEY: 'pub_test_key',
  GATEWAY_PRIVATE_KEY: 'prv_test_key',
  GATEWAY_INTEGRITY_SECRET: 'test_integrity_secret',
  GATEWAY_EVENTS_SECRET: 'test_events_secret',
};

async function createApp(config: Env = env): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ logger: false });
  configureApp(app, config);
  await app.init();
  return app;
}

describe('API bootstrap (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health reports the service as up', async () => {
    const response = await request(app.getHttpServer()).get('/api/health').expect(200);

    expect(response.body).toEqual({ status: 'ok', uptimeSeconds: expect.any(Number) });
  });

  it('sends security headers', async () => {
    const response = await request(app.getHttpServer()).get('/api/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['strict-transport-security']).toBeDefined();
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('allows CORS only for configured origins', async () => {
    const allowed = await request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    const denied = await request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');

    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('returns the standard error shape for unknown routes', async () => {
    const response = await request(app.getHttpServer()).get('/api/unknown').expect(404);

    expect(response.body).toMatchObject({
      statusCode: 404,
      error: 'Not Found',
      path: '/api/unknown',
    });
  });

  it('tags every response with a request id, keeping valid ids sent by the client', async () => {
    const generated = await request(app.getHttpServer()).get('/api/health').expect(200);
    const forwarded = await request(app.getHttpServer())
      .get('/api/health')
      .set('X-Request-Id', 'client-req-123')
      .expect(200);
    const replaced = await request(app.getHttpServer())
      .get('/api/health')
      .set('X-Request-Id', 'bad id')
      .expect(200);

    expect(generated.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(forwarded.headers['x-request-id']).toBe('client-req-123');
    expect(replaced.headers['x-request-id']).not.toBe('bad id');
  });

  it('serves the OpenAPI document', async () => {
    const response = await request(app.getHttpServer()).get('/docs-json').expect(200);

    expect(response.body.info.title).toBe('Payment Gateway API');
  });
});

describe('Configurable behavior (e2e)', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
  });

  it('does not expose the docs when Swagger is disabled', async () => {
    app = await createApp(loadEnv({ ...baseConfig, SWAGGER_ENABLED: 'false' }));

    await request(app.getHttpServer()).get('/docs-json').expect(404);
  });

  it('answers 429 once a client exceeds the limit, but never throttles health checks', async () => {
    app = await createApp(loadEnv({ ...baseConfig, THROTTLE_LIMIT: '3' }));
    const server = app.getHttpServer();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await request(server).get('/api/unknown').expect(404);
    }

    const throttled = await request(server).get('/api/unknown').expect(429);

    expect(throttled.body).toMatchObject({ statusCode: 429, error: 'Too Many Requests' });
    await request(server).get('/api/health').expect(200);
  });
});
