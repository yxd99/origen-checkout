import { describe, expect, it } from '@jest/globals';

import {
  coffeeProduct,
  failingProductRepository,
  productRepositoryWith,
} from '../../../../test/doubles/products.js';
import { GetProductUseCase } from '../get-product.use-case.js';

describe('GetProductUseCase', () => {
  it('returns the product when it exists', async () => {
    const result = await new GetProductUseCase(productRepositoryWith([coffeeProduct])).execute(
      coffeeProduct.id,
    );

    expect(result.isOk() && result.value).toEqual(coffeeProduct);
  });

  it('fails with PRODUCT_NOT_FOUND when it does not exist', async () => {
    const result = await new GetProductUseCase(productRepositoryWith([])).execute(coffeeProduct.id);

    expect(result.isErr() && result.error).toEqual({
      code: 'PRODUCT_NOT_FOUND',
      message: `Product ${coffeeProduct.id} was not found`,
    });
  });

  it('propagates persistence errors', async () => {
    const result = await new GetProductUseCase(failingProductRepository).execute(coffeeProduct.id);

    expect(result.isErr() && result.error.code).toBe('PERSISTENCE_ERROR');
  });
});
