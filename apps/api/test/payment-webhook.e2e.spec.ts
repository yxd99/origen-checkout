import { createHash } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PAYMENT_GATEWAY } from '../src/checkout/domain/payment-gateway';
import { TRANSACTION_REPOSITORY } from '../src/checkout/domain/transaction.repository';
import { PRODUCT_REPOSITORY } from '../src/products/domain/product.repository';
import {
  checkoutRequest,
  FakeGateway,
  InMemoryProducts,
  InMemoryTransactions,
} from './doubles/checkout';

const products = new InMemoryProducts();
const transactions = new InMemoryTransactions(products);
const gateway = new FakeGateway();
gateway.createReply = () => FakeGateway.failure('PAYMENT_GATEWAY_UNAVAILABLE');

function signedEvent(reference: string, amountInCents: number, status: string) {
  const transaction = {
    id: 'gw-webhook-1',
    amount_in_cents: amountInCents,
    reference,
    currency: 'COP',
    status,
    status_message: null,
  };
  const timestamp = 1_797_475_429;
  const checksum = createHash('sha256')
    .update(`${transaction.id}${status}${amountInCents}${timestamp}test_events_secret`)
    .digest('hex');
  return {
    event: 'transaction.updated',
    data: { transaction },
    environment: 'test',
    signature: {
      properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
      checksum,
    },
    timestamp,
    sent_at: '2026-12-16T12:00:00.000Z',
  };
}

describe('Payment webhook (e2e)', () => {
  let app: INestApplication;
  let created: { id: string; reference: string; totalInCents: number; accessToken: string };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PRODUCT_REPOSITORY)
      .useValue(products)
      .overrideProvider(TRANSACTION_REPOSITORY)
      .useValue(transactions)
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(gateway)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();

    const response = await request(app.getHttpServer())
      .post('/api/transactions')
      .send({ ...checkoutRequest, quantity: 1 })
      .expect(201);
    created = response.body;
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects events with an invalid signature', async () => {
    const event = signedEvent(created.reference, created.totalInCents, 'APPROVED');
    event.signature.checksum = 'f'.repeat(64);

    const response = await request(app.getHttpServer())
      .post('/api/webhooks/payments')
      .send(event)
      .expect(401);

    expect(response.body).toMatchObject({ code: 'INVALID_EVENT_SIGNATURE' });
  });

  it('acknowledges but ignores updates whose amount does not match the order', async () => {
    await request(app.getHttpServer())
      .post('/api/webhooks/payments')
      .send(signedEvent(created.reference, 1, 'APPROVED'))
      .expect(200, { received: true });

    expect(transactions.items.get(created.id)?.status).toBe('PENDING');
  });

  it('settles the transaction from the payment read back from the gateway', async () => {
    gateway.getReply = () =>
      FakeGateway.payment('APPROVED', {
        id: 'gw-webhook-1',
        reference: created.reference,
        amountInCents: created.totalInCents,
      });

    await request(app.getHttpServer())
      .post('/api/webhooks/payments')
      .send(signedEvent(created.reference, created.totalInCents, 'APPROVED'))
      .expect(200, { received: true });

    const response = await request(app.getHttpServer())
      .get(`/api/transactions/${created.id}`)
      .set('X-Transaction-Token', created.accessToken)
      .expect(200);

    expect(response.body).toMatchObject({ status: 'APPROVED', deliveryStatus: 'ASSIGNED' });
  });

  it('acknowledges updates for unknown references', async () => {
    await request(app.getHttpServer())
      .post('/api/webhooks/payments')
      .send(signedEvent('ORD-UNKNOWN', 100, 'APPROVED'))
      .expect(200, { received: true });
  });

  it('acknowledges signed events that are not transaction updates', async () => {
    const event = { ...signedEvent(created.reference, created.totalInCents, 'APPROVED') };
    event.event = 'nequi_token.updated';

    await request(app.getHttpServer())
      .post('/api/webhooks/payments')
      .send(event)
      .expect(200, { received: true });
  });

  it('answers 503 when the update cannot be stored so the gateway retries', async () => {
    const second = await request(app.getHttpServer())
      .post('/api/transactions')
      .send({ ...checkoutRequest, quantity: 1 })
      .expect(201);
    gateway.getReply = () =>
      FakeGateway.payment('APPROVED', {
        id: 'gw-webhook-2',
        reference: second.body.reference,
        amountInCents: second.body.totalInCents,
      });
    transactions.failing.add('finalize');

    await request(app.getHttpServer())
      .post('/api/webhooks/payments')
      .send({ ...signedEvent(second.body.reference, second.body.totalInCents, 'APPROVED') })
      .expect(503);
    transactions.failing.delete('finalize');
  });
});
