import { describe, expect, it } from '@jest/globals';

import {
  coffee,
  failingProductRepository,
  productRepositoryWith,
} from '../../../../test/doubles/products';
import { GetProductUseCase } from '../get-product.use-case';

describe('GetProductUseCase', () => {
  it('returns the product when it exists', async () => {
    const result = await new GetProductUseCase(productRepositoryWith([coffee])).execute(coffee.id);

    expect(result.isOk() && result.value).toEqual(coffee);
  });

  it('fails with PRODUCT_NOT_FOUND when it does not exist', async () => {
    const result = await new GetProductUseCase(productRepositoryWith([])).execute(coffee.id);

    expect(result.isErr() && result.error).toEqual({
      code: 'PRODUCT_NOT_FOUND',
      message: `Product ${coffee.id} was not found`,
    });
  });

  it('propagates persistence errors', async () => {
    const result = await new GetProductUseCase(failingProductRepository).execute(coffee.id);

    expect(result.isErr() && result.error.code).toBe('PERSISTENCE_ERROR');
  });
});
