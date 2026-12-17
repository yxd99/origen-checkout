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
  coffeeVariant,
  FakeGateway,
  InMemoryProducts,
  InMemoryTransactions,
  TEST_FORTUNE,
} from './doubles/checkout';

const TOKEN_HEADER = 'X-Transaction-Token';
const products = new InMemoryProducts();
const transactions = new InMemoryTransactions(products);
const gateway = new FakeGateway();

const body = {
  variantId: coffeeVariant.id,
  quantity: 1,
  customer: { fullName: 'Yesid Hernandez', email: 'yesid@example.com', phoneNumber: '3001234567' },
  delivery: {
    addressLine1: 'Calle 10 # 20-30',
    municipalityCode: '63001',
    phoneNumber: '3001234567',
  },
  payment: {
    cardToken: 'tok_test_123',
    installments: 1,
    acceptanceToken: 'acc',
    personalDataAuthToken: 'pda',
  },
};

describe('Checkout (e2e)', () => {
  let app: INestApplication;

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
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/checkout/config returns fees, public key and acceptance documents', async () => {
    const response = await request(app.getHttpServer()).get('/api/checkout/config').expect(200);

    expect(response.body).toEqual({
      publicKey: 'pub_test_key',
      gatewayBaseUrl: 'https://sandbox.gateway.test/v1',
      baseFeeInCents: 200_000,
      deliveryFeeInCents: 1_000_000,
      acceptanceToken: 'acc',
      acceptancePermalink: 'https://terms.test',
      personalDataAuthToken: 'pda',
      personalDataAuthPermalink: 'https://data.test',
    });
  });

  it('POST /api/transactions creates a PENDING transaction without exposing gateway ids', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/transactions')
      .set('Idempotency-Key', 'checkout-key-1')
      .send(body)
      .expect(201);

    expect(response.body).toMatchObject({
      status: 'PENDING',
      variantId: coffeeVariant.id,
      productName: 'Café Sierra Nevada',
      variantLabel: '500 g · En grano',
      quantity: 1,
      totalInCents: 6_000_000,
      cardLastFour: '4242',
      deliveryStatus: 'PENDING',
      createdAt: '2026-12-16T12:00:00.000Z',
      finalizedAt: null,
      fortune: null,
      accessToken: expect.stringMatching(/^[\w-]{43}$/),
    });
    expect(response.body).not.toHaveProperty('gatewayTransactionId');
  });

  it('GET /api/transactions/:id syncs the status with the gateway', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/transactions')
      .set('Idempotency-Key', 'checkout-key-1')
      .send(body)
      .expect(201);

    const response = await request(app.getHttpServer())
      .get(`/api/transactions/${created.body.id}`)
      .set(TOKEN_HEADER, created.body.accessToken)
      .expect(200);

    expect(response.body).toMatchObject({
      id: created.body.id,
      status: 'APPROVED',
      deliveryStatus: 'ASSIGNED',
      fortune: TEST_FORTUNE,
    });
  });

  it('POST /api/transactions validates the body and the idempotency key', async () => {
    const invalidBody = await request(app.getHttpServer())
      .post('/api/transactions')
      .send({ ...body, quantity: 0, payment: { ...body.payment, cardToken: '4242424242424242' } })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/transactions')
      .set('Idempotency-Key', 'bad key!')
      .send(body)
      .expect(400);

    expect(invalidBody.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'quantity' }),
        expect.objectContaining({ field: 'payment.cardToken' }),
      ]),
    );
  });

  it('POST /api/transactions answers 400 when the city is not in DIVIPOLA', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/transactions')
      .send({ ...body, delivery: { ...body.delivery, municipalityCode: '63999' } })
      .expect(400);

    expect(response.body.details).toEqual([
      expect.objectContaining({
        field: 'delivery.municipalityCode',
        message: 'Select a valid city',
      }),
    ]);
  });

  it('POST /api/transactions answers 404 for an unknown product variant', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/transactions')
      .send({ ...body, variantId: '0193f1a2-7c4e-7a3b-9d10-000000000000' })
      .expect(404);

    expect(response.body).toMatchObject({ code: 'PRODUCT_VARIANT_NOT_FOUND' });
  });

  it('POST /api/transactions answers 409 when there is not enough stock', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/transactions')
      .send({ ...body, quantity: 10 })
      .expect(409);

    expect(response.body).toMatchObject({ code: 'INSUFFICIENT_STOCK' });
  });

  it('GET /api/transactions/:id hides a transaction from anyone without its access token', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/transactions')
      .set('Idempotency-Key', 'checkout-key-owner')
      .send(body)
      .expect(201);
    const other = await request(app.getHttpServer())
      .post('/api/transactions')
      .set('Idempotency-Key', 'checkout-key-other')
      .send(body)
      .expect(201);
    const replay = await request(app.getHttpServer())
      .post('/api/transactions')
      .set('Idempotency-Key', 'checkout-key-owner')
      .send(body)
      .expect(201);
    const path = `/api/transactions/${created.body.id}`;

    const anonymous = await request(app.getHttpServer()).get(path).expect(404);
    await request(app.getHttpServer())
      .get(path)
      .set(TOKEN_HEADER, other.body.accessToken)
      .expect(404);
    await request(app.getHttpServer()).get(path).set(TOKEN_HEADER, 'not-a-token').expect(404);

    expect(anonymous.body).toMatchObject({ code: 'TRANSACTION_NOT_FOUND' });
    expect(anonymous.body).not.toHaveProperty('reference');
    expect(replay.body.accessToken).toBe(created.body.accessToken);

    const owner = await request(app.getHttpServer())
      .get(path)
      .set(TOKEN_HEADER, created.body.accessToken)
      .expect(200);
    expect(created.headers['cache-control']).toBe('private, no-store');
    expect(owner.headers['cache-control']).toBe('private, no-store');
  });

  it('GET /api/transactions/:id answers 404 for unknown transactions', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/transactions/0193f1a2-0000-7000-8000-999999999999')
      .expect(404);

    expect(response.body).toMatchObject({ code: 'TRANSACTION_NOT_FOUND' });
  });

  it('GET /api/checkout/config answers 503 when the gateway is down', async () => {
    const working = gateway.acceptanceReply;
    gateway.acceptanceReply = () => FakeGateway.failure('PAYMENT_GATEWAY_UNAVAILABLE') as never;

    const response = await request(app.getHttpServer()).get('/api/checkout/config').expect(503);

    expect(response.body).toMatchObject({ code: 'PAYMENT_GATEWAY_UNAVAILABLE' });
    gateway.acceptanceReply = working;
  });
});
