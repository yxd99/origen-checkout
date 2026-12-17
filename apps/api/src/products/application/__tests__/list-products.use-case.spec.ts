import { describe, expect, it } from '@jest/globals';

import {
  coffeeProduct,
  failingProductRepository,
  productRepositoryWith,
} from '../../../../test/doubles/products.js';
import { ListProductsUseCase } from '../list-products.use-case.js';

describe('ListProductsUseCase', () => {
  it('returns every product', async () => {
    const result = await new ListProductsUseCase(productRepositoryWith([coffeeProduct])).execute();

    expect(result.unwrapOr([])).toEqual([coffeeProduct]);
  });

  it('propagates persistence errors', async () => {
    const result = await new ListProductsUseCase(failingProductRepository).execute();

    expect(result.isErr() && result.error.code).toBe('PERSISTENCE_ERROR');
  });
});
