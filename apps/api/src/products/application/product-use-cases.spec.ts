import { describe, expect, it } from '@jest/globals';

import { AsyncResult, err, ok } from '../../shared/domain/result.js';
import type { Product } from '../domain/product.js';
import type { ProductRepository } from '../domain/product.repository.js';
import { GetProductUseCase } from './get-product.use-case.js';
import { ListProductsUseCase } from './list-products.use-case.js';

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

function repositoryWith(products: Product[]): ProductRepository {
  return {
    findAll: () => AsyncResult.from(ok(products)),
    findById: (id) => AsyncResult.from(ok(products.find((product) => product.id === id) ?? null)),
  };
}

const failingRepository: ProductRepository = {
  findAll: () =>
    AsyncResult.from(err({ code: 'PERSISTENCE_ERROR', message: 'Database unavailable' })),
  findById: () =>
    AsyncResult.from(err({ code: 'PERSISTENCE_ERROR', message: 'Database unavailable' })),
};

describe('ListProductsUseCase', () => {
  it('returns every product', async () => {
    const result = await new ListProductsUseCase(repositoryWith([coffee])).execute();

    expect(result.unwrapOr([])).toEqual([coffee]);
  });

  it('propagates persistence errors', async () => {
    const result = await new ListProductsUseCase(failingRepository).execute();

    expect(result.isErr() && result.error.code).toBe('PERSISTENCE_ERROR');
  });
});

describe('GetProductUseCase', () => {
  it('returns the product when it exists', async () => {
    const result = await new GetProductUseCase(repositoryWith([coffee])).execute(coffee.id);

    expect(result.isOk() && result.value).toEqual(coffee);
  });

  it('fails with PRODUCT_NOT_FOUND when it does not exist', async () => {
    const result = await new GetProductUseCase(repositoryWith([])).execute(coffee.id);

    expect(result.isErr() && result.error).toEqual({
      code: 'PRODUCT_NOT_FOUND',
      message: `Product ${coffee.id} was not found`,
    });
  });

  it('propagates persistence errors', async () => {
    const result = await new GetProductUseCase(failingRepository).execute(coffee.id);

    expect(result.isErr() && result.error.code).toBe('PERSISTENCE_ERROR');
  });
});
