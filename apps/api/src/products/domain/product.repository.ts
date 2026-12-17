import type { PersistenceError } from '../../shared/domain/domain-error';
import type { AsyncResult } from '../../shared/domain/result';
import type { Product } from './product';

export const PRODUCT_REPOSITORY = Symbol('ProductRepository');

export interface ProductRepository {
  findAll(): AsyncResult<Product[], PersistenceError>;
  findById(id: string): AsyncResult<Product | null, PersistenceError>;
}
