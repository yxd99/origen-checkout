import type { INestApplication } from '@nestjs/common';
import { Body, Controller, NotFoundException, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { close, flush } from '@sentry/nestjs';
import request from 'supertest';

import { configureApp } from '../src/app.setup';
import { MonitoredLogger } from '../src/shared/infrastructure/monitoring/monitored-logger';
import { startMonitoring } from '../src/shared/infrastructure/monitoring/monitoring';

const TRACE_ID = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';

@Controller()
class FailingController {
  @Post('crash')
  crash(@Body() body: { email: string }): never {
    const customerEmail = body.email;
    throw new Error(customerEmail ? 'Unexpected failure' : 'No email');
  }

  @Post('missing')
  missing(): never {
    throw new NotFoundException();
  }
}

describe('Error monitoring (e2e)', () => {
  let app: INestApplication;
  const envelopes: unknown[] = [];

  beforeAll(async () => {
    startMonitoring({
      dsn: 'https://public@errors.example.com/1',
      environment: 'test',
      release: 'abc1234',
      transport: () => ({
        send: (envelope) => {
          envelopes.push(envelope);
          return Promise.resolve({});
        },
        flush: () => Promise.resolve(true),
      }),
    });
    const moduleRef = await Test.createTestingModule({
      controllers: [FailingController],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.listen(0);
  });

  beforeEach(() => {
    envelopes.length = 0;
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  const sent = async (type: string): Promise<string[]> => {
    await flush();
    return envelopes
      .map((envelope) => JSON.stringify(envelope))
      .filter((text) => text.includes(`"type":"${type}"`));
  };

  it('reports unexpected errors with the request id and without customer data', async () => {
    await request(app.getHttpServer())
      .post('/api/crash?token=query-secret')
      .set('X-Request-Id', 'request-0001')
      .set('X-Transaction-Token', 'access-secret')
      .set('sentry-trace', `${TRACE_ID}-1234567890abcdef-1`)
      .set('Cookie', 'session=cookie-secret')
      .send({ email: 'ana@example.com', payment: { cardToken: 'tok_test_secret' } })
      .expect(500);

    const events = await sent('event');
    expect(events).toHaveLength(1);
    const [event] = events;
    expect(event).toContain('Unexpected failure');
    expect(event).toContain('"request_id":"request-0001"');
    expect(event).toContain('"release":"abc1234"');
    expect(event).toContain(`"trace_id":"${TRACE_ID}"`);
    for (const secret of [
      'ana@example.com',
      'tok_test_secret',
      'access-secret',
      'cookie-secret',
      'query-secret',
    ]) {
      expect(JSON.stringify(envelopes)).not.toContain(secret);
    }
  });

  it('does not report expected errors', async () => {
    await request(app.getHttpServer()).post('/api/missing').expect(404);

    expect(await sent('event')).toHaveLength(0);
  });

  it('sends the API logs and leaves the health checks out', async () => {
    jest.spyOn(process.stdout, 'write').mockReturnValue(true);
    jest.spyOn(process.stderr, 'write').mockReturnValue(true);
    const logger = new MonitoredLogger();

    logger.log('GET /api/health 200 1ms', 'HTTP');
    logger.log('GET /api/products 200 5ms', 'HTTP');
    logger.warn('Slow gateway', 'Gateway');
    logger.error('Gateway down', 'Gateway');
    jest.restoreAllMocks();

    const logs = (await sent('log')).join('');
    expect(logs).toContain('GET /api/products 200 5ms');
    expect(logs).toContain('Slow gateway');
    expect(logs).toContain('Gateway down');
    expect(logs).not.toContain('/api/health');
  });
});
