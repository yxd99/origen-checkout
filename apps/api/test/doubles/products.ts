import type { Product } from '../../src/products/domain/product.js';
import type { ProductRepository } from '../../src/products/domain/product.repository.js';
import { AsyncResult, err, ok } from '../../src/shared/domain/result.js';

export const coffeeProduct: Product = {
  id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9b10',
  slug: 'cafe-sierra-nevada-500g',
  name: 'Café Sierra Nevada 500 g',
  description: 'Café de origen',
  imageUrl: '/images/products/cafe-sierra-nevada-500g.webp',
  priceInCents: 4_800_000,
  currency: 'COP',
  stock: 25,
};

export function productRepositoryWith(products: Product[]): ProductRepository {
  return {
    findAll: () => AsyncResult.from(ok(products)),
    findById: (id) => AsyncResult.from(ok(products.find((product) => product.id === id) ?? null)),
  };
}

export const failingProductRepository: ProductRepository = {
  findAll: () =>
    AsyncResult.from(err({ code: 'PERSISTENCE_ERROR', message: 'Database unavailable' })),
  findById: () =>
    AsyncResult.from(err({ code: 'PERSISTENCE_ERROR', message: 'Database unavailable' })),
};
