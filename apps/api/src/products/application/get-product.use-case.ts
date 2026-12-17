import type { PersistenceError } from '../../shared/domain/domain-error.js';
import type { AsyncResult } from '../../shared/domain/result.js';
import { err, ok } from '../../shared/domain/result.js';
import type { Product } from '../domain/product.js';
import type { ProductNotFoundError } from '../domain/product.errors.js';
import { productNotFound } from '../domain/product.errors.js';
import type { ProductRepository } from '../domain/product.repository.js';

export class GetProductUseCase {
  constructor(private readonly products: ProductRepository) {}

  execute(id: string): AsyncResult<Product, ProductNotFoundError | PersistenceError> {
    return this.products
      .findById(id)
      .andThen((product) => (product ? ok(product) : err(productNotFound(id))));
  }
}
