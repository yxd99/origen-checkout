import type { PersistenceError } from '../../shared/domain/domain-error.js';
import type { AsyncResult } from '../../shared/domain/result.js';
import type { Product } from './product.js';

export const PRODUCT_REPOSITORY = Symbol('ProductRepository');

export interface ProductRepository {
  findAll(): AsyncResult<Product[], PersistenceError>;
  findById(id: string): AsyncResult<Product | null, PersistenceError>;
}
