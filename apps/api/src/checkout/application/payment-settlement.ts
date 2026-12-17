import type { PersistenceError } from '../../shared/domain/domain-error.js';
import { AsyncResult, ok } from '../../shared/domain/result.js';
import type { GatewayPayment } from '../domain/payment-gateway.js';
import type { Transaction } from '../domain/transaction.js';
import type { TransactionRepository } from '../domain/transaction.repository.js';

export const ORPHAN_TRANSACTION_AFTER_MS = 10 * 60 * 1000;

export class PaymentSettlement {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  settle(
    transaction: Transaction,
    payment: GatewayPayment | null,
  ): AsyncResult<Transaction, PersistenceError> {
    if (transaction.status !== 'PENDING') return AsyncResult.from(ok(transaction));

    if (!payment) {
      return this.isOrphan(transaction)
        ? this.transactions.finalize(transaction.id, {
            status: 'ERROR',
            statusMessage: 'The payment was never received by the gateway',
          })
        : AsyncResult.from(ok(transaction));
    }

    const attached = transaction.gatewayTransactionId
      ? AsyncResult.from(ok<Transaction, PersistenceError>(transaction))
      : this.transactions.attachGatewayPayment(transaction.id, {
          gatewayTransactionId: payment.id,
          cardBrand: payment.cardBrand,
          cardLastFour: payment.cardLastFour,
        });

    return attached.andThen((current) =>
      payment.status === 'PENDING'
        ? ok<Transaction, PersistenceError>(current)
        : this.transactions.finalize(current.id, {
            status: payment.status,
            statusMessage: payment.statusMessage,
          }),
    );
  }

  private isOrphan(transaction: Transaction): boolean {
    return this.now().getTime() - transaction.createdAt.getTime() >= ORPHAN_TRANSACTION_AFTER_MS;
  }
}
