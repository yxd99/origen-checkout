import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PRODUCT_REPOSITORY } from '../src/products/domain/product.repository';
import { AsyncResult, err } from '../src/shared/domain/result';
import { coffee, productRepositoryWith } from './doubles/products';

let databaseDown = false;
const repository = productRepositoryWith([coffee]);
const fakeRepository = {
  ...repository,
  findAll: () =>
    databaseDown
      ? AsyncResult.from(
          err({ code: 'PERSISTENCE_ERROR' as const, message: 'The data store is not available' }),
        )
      : repository.findAll(),
};

const coffeeResponse = { ...coffee, fromPriceInCents: 2_600_000, totalStock: 77 };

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

  it('GET /api/products lists products with their variants, starting price and stock', async () => {
    const response = await request(app.getHttpServer()).get('/api/products').expect(200);

    expect(response.body).toEqual([coffeeResponse]);
  });

  it('GET /api/products/:id returns one product', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/products/${coffee.id}`)
      .expect(200);

    expect(response.body).toEqual(coffeeResponse);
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
