import type { DomainError } from '../../shared/domain/domain-error';

export type ProductNotFoundError = DomainError<'PRODUCT_NOT_FOUND'>;

export const productNotFound = (id: string): ProductNotFoundError => ({
  code: 'PRODUCT_NOT_FOUND',
  message: `Product ${id} was not found`,
});

export type ProductVariantNotFoundError = DomainError<'PRODUCT_VARIANT_NOT_FOUND'>;

export const productVariantNotFound = (id: string): ProductVariantNotFoundError => ({
  code: 'PRODUCT_VARIANT_NOT_FOUND',
  message: `Product variant ${id} was not found`,
});
