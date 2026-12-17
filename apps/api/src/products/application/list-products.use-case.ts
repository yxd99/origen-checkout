import type { PersistenceError } from '../../shared/domain/domain-error';
import type { AsyncResult } from '../../shared/domain/result';
import type { Product } from '../domain/product';
import type { ProductRepository } from '../domain/product.repository';

export class ListProductsUseCase {
  constructor(private readonly products: ProductRepository) {}

  execute(): AsyncResult<Product[], PersistenceError> {
    return this.products.findAll();
  }
}
