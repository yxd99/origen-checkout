import type { PersistenceError } from '../../shared/domain/domain-error';
import type { AsyncResult } from '../../shared/domain/result';
import { err, ok } from '../../shared/domain/result';
import type { Product } from '../domain/product';
import type { ProductNotFoundError } from '../domain/product.errors';
import { productNotFound } from '../domain/product.errors';
import type { ProductRepository } from '../domain/product.repository';

export class GetProductUseCase {
  constructor(private readonly products: ProductRepository) {}

  execute(id: string): AsyncResult<Product, ProductNotFoundError | PersistenceError> {
    return this.products
      .findById(id)
      .andThen((product) => (product ? ok(product) : err(productNotFound(id))));
  }
}
