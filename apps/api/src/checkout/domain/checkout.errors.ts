import type { DomainError } from '../../shared/domain/domain-error.js';

export type InsufficientStockError = DomainError<'INSUFFICIENT_STOCK'>;
export type TransactionNotFoundError = DomainError<'TRANSACTION_NOT_FOUND'>;

export const insufficientStock = (productId: string): InsufficientStockError => ({
  code: 'INSUFFICIENT_STOCK',
  message: `Product ${productId} does not have enough units in stock`,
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
