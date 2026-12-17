import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { Product } from '../src/products/domain/product.js';
import type { ProductRepository } from '../src/products/domain/product.repository.js';
import { PRODUCT_REPOSITORY } from '../src/products/domain/product.repository.js';
import { AsyncResult, err, ok } from '../src/shared/domain/result.js';

const coffee: Product = {
  id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9b10',
  slug: 'cafe-sierra-nevada-500g',
  name: 'Café Sierra Nevada 500 g',
  description: 'Café de origen',
  imageUrl: '/images/products/cafe-sierra-nevada-500g.webp',
  priceInCents: 4_800_000,
  currency: 'COP',
  stock: 25,
};

let databaseDown = false;
const fakeRepository: ProductRepository = {
  findAll: () =>
    AsyncResult.from(
      databaseDown
        ? err({ code: 'PERSISTENCE_ERROR' as const, message: 'The data store is not available' })
        : ok([coffee]),
    ),
  findById: (id) => AsyncResult.from(ok(id === coffee.id ? coffee : null)),
};

describe('Products (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PRODUCT_REPOSITORY)
      .useValue(fakeRepository)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/products lists products with their stock', async () => {
    const response = await request(app.getHttpServer()).get('/api/products').expect(200);

    expect(response.body).toEqual([coffee]);
  });

  it('GET /api/products/:id returns one product', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/products/${coffee.id}`)
      .expect(200);

    expect(response.body).toEqual(coffee);
  });

  it('GET /api/products/:id answers 404 with the domain error code', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/products/0193f1a2-7c4e-7a3b-9d10-000000000000')
      .expect(404);

    expect(response.body).toMatchObject({ statusCode: 404, code: 'PRODUCT_NOT_FOUND' });
  });

  it('GET /api/products/:id rejects ids that are not UUIDs', async () => {
    await request(app.getHttpServer()).get('/api/products/123').expect(400);
  });

  it('answers 503 when the data store is down', async () => {
    databaseDown = true;

    const response = await request(app.getHttpServer()).get('/api/products').expect(503);

    expect(response.body).toMatchObject({ code: 'PERSISTENCE_ERROR' });
    databaseDown = false;
  });
});
