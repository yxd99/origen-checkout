import type { PersistenceError } from '../../shared/domain/domain-error.js';
import type { AsyncResult } from '../../shared/domain/result.js';
import type { Product } from '../domain/product.js';
import type { ProductRepository } from '../domain/product.repository.js';

export class ListProductsUseCase {
  constructor(private readonly products: ProductRepository) {}

  execute(): AsyncResult<Product[], PersistenceError> {
    return this.products.findAll();
  }
}
