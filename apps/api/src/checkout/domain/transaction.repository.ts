import type { Customer, FinalTransactionStatus } from '@repo/shared';

import type { PersistenceError } from '../../shared/domain/domain-error';
import type { AsyncResult } from '../../shared/domain/result';
import type { IdempotencyConflictError, InsufficientStockError } from './checkout.errors';
import type { DeliveryAddress, Transaction } from './transaction';

export const TRANSACTION_REPOSITORY = Symbol('TransactionRepository');

export interface PendingTransactionDraft {
  reference: string;
  idempotencyKey: string | null;
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string | null;
  quantity: number;
  unitPriceInCents: number;
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
  currency: string;
  customer: Customer;
  delivery: DeliveryAddress;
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
