import { TransactionStatus } from '@repo/shared';

import type { PersistenceError } from '../../shared/domain/domain-error.js';
import { AsyncResult, err, ok } from '../../shared/domain/result.js';
import type { TransactionNotFoundError } from '../domain/checkout.errors.js';
import { transactionNotFound } from '../domain/checkout.errors.js';
import type { PaymentGateway } from '../domain/payment-gateway.js';
import type { Transaction } from '../domain/transaction.js';
import type { TransactionRepository } from '../domain/transaction.repository.js';
import type { PaymentSettlement } from './payment-settlement.js';

export class GetTransactionUseCase {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly gateway: PaymentGateway,
    private readonly settlement: PaymentSettlement,
  ) {}

  execute(id: string): AsyncResult<Transaction, TransactionNotFoundError | PersistenceError> {
    return this.transactions
      .findById(id)
      .andThen((transaction) =>
        transaction
          ? ok<Transaction, TransactionNotFoundError>(transaction)
          : err<Transaction, TransactionNotFoundError>(transactionNotFound(id)),
      )
      .andThen((transaction) => this.sync(transaction));
  }

  private sync(transaction: Transaction): AsyncResult<Transaction, PersistenceError> {
    if (transaction.status !== TransactionStatus.Pending) return AsyncResult.from(ok(transaction));

    const lookup = transaction.gatewayTransactionId
      ? this.gateway.getPayment(transaction.gatewayTransactionId)
      : this.gateway.findPaymentByReference(transaction.reference);

    return lookup
      .andThen((payment) => this.settlement.settle(transaction, payment))
      .orElse((error) =>
        error.code === 'PERSISTENCE_ERROR'
          ? err<Transaction, PersistenceError>(error)
          : ok<Transaction, PersistenceError>(transaction),
      );
  }
}
