import type { Customer, Delivery } from '@repo/shared';

import type { PersistenceError } from '../../shared/domain/domain-error.js';
import type { AsyncResult } from '../../shared/domain/result.js';
import type { IdempotencyConflictError, InsufficientStockError } from './checkout.errors.js';
import type { FinalTransactionStatus, Transaction } from './transaction.js';

export const TRANSACTION_REPOSITORY = Symbol('TransactionRepository');

export interface PendingTransactionDraft {
  reference: string;
  idempotencyKey: string | null;
  productId: string;
  quantity: number;
  unitPriceInCents: number;
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
  currency: string;
  customer: Customer;
  delivery: Delivery;
}

export interface GatewayAttachment {
  gatewayTransactionId: string;
  cardBrand: string | null;
  cardLastFour: string | null;
}

export interface TransactionOutcome {
  status: FinalTransactionStatus;
  statusMessage: string | null;
}

export interface TransactionRepository {
  createPending(
    draft: PendingTransactionDraft,
  ): AsyncResult<Transaction, InsufficientStockError | IdempotencyConflictError | PersistenceError>;
  findById(id: string): AsyncResult<Transaction | null, PersistenceError>;
  findByReference(reference: string): AsyncResult<Transaction | null, PersistenceError>;
  findByIdempotencyKey(key: string): AsyncResult<Transaction | null, PersistenceError>;
  findStalePending(
    createdBefore: Date,
    limit: number,
  ): AsyncResult<Transaction[], PersistenceError>;
  attachGatewayPayment(
    id: string,
    attachment: GatewayAttachment,
  ): AsyncResult<Transaction, PersistenceError>;
  finalize(id: string, outcome: TransactionOutcome): AsyncResult<Transaction, PersistenceError>;
}
