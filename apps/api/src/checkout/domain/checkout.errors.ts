import type { DomainError } from '../../shared/domain/domain-error';

export type InsufficientStockError = DomainError<'INSUFFICIENT_STOCK'>;
export type TransactionNotFoundError = DomainError<'TRANSACTION_NOT_FOUND'>;

export const insufficientStock = (variantId: string): InsufficientStockError => ({
  code: 'INSUFFICIENT_STOCK',
  message: `Product variant ${variantId} does not have enough units in stock`,
});

export type MunicipalityNotFoundError = DomainError<'MUNICIPALITY_NOT_FOUND'>;

export const municipalityNotFound = (code: string): MunicipalityNotFoundError => ({
  code: 'MUNICIPALITY_NOT_FOUND',
  message: `Municipality ${code} is not in DIVIPOLA`,
});

export const transactionNotFound = (id: string): TransactionNotFoundError => ({
  code: 'TRANSACTION_NOT_FOUND',
  message: `Transaction ${id} was not found`,
});

export type IdempotencyConflictError = DomainError<'IDEMPOTENCY_CONFLICT'>;

export const idempotencyConflict = (): IdempotencyConflictError => ({
  code: 'IDEMPOTENCY_CONFLICT',
  message: 'A request with this Idempotency-Key is already being processed',
});

export type PaymentAmountMismatchError = DomainError<'PAYMENT_AMOUNT_MISMATCH'>;

export const paymentAmountMismatch = (reference: string): PaymentAmountMismatchError => ({
  code: 'PAYMENT_AMOUNT_MISMATCH',
  message: `The payment update for ${reference} does not match the order amount`,
});
