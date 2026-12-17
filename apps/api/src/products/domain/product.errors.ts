import type { DomainError } from '../../shared/domain/domain-error.js';

export type ProductNotFoundError = DomainError<'PRODUCT_NOT_FOUND'>;

export const productNotFound = (id: string): ProductNotFoundError => ({
  code: 'PRODUCT_NOT_FOUND',
  message: `Product ${id} was not found`,
});
