import { describe, expect, it } from '@jest/globals';

import {
  coffee,
  failingProductRepository,
  productRepositoryWith,
} from '../../../../test/doubles/products';
import { ListProductsUseCase } from '../list-products.use-case';

describe('ListProductsUseCase', () => {
  it('returns every product', async () => {
    const result = await new ListProductsUseCase(productRepositoryWith([coffee])).execute();

    expect(result.unwrapOr([])).toEqual([coffee]);
  });

  it('propagates persistence errors', async () => {
    const result = await new ListProductsUseCase(failingProductRepository).execute();

    expect(result.isErr() && result.error.code).toBe('PERSISTENCE_ERROR');
  });
});
