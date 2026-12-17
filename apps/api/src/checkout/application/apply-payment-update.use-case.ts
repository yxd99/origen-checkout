import type { PersistenceError } from '../../shared/domain/domain-error.js';
import { AsyncResult, err, ok } from '../../shared/domain/result.js';
import type { PaymentAmountMismatchError } from '../domain/checkout.errors.js';
import { paymentAmountMismatch } from '../domain/checkout.errors.js';
import type { PaymentUpdate } from '../domain/payment-gateway.js';
import type { Transaction } from '../domain/transaction.js';
import type { TransactionRepository } from '../domain/transaction.repository.js';
import type { PaymentSettlement } from './payment-settlement.js';

export type ApplyPaymentUpdateError = PaymentAmountMismatchError | PersistenceError;

export class ApplyPaymentUpdateUseCase {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly settlement: PaymentSettlement,
  ) {}

  execute(update: PaymentUpdate): AsyncResult<Transaction | null, ApplyPaymentUpdateError> {
    return this.transactions
      .findByReference(update.reference)
      .andThen((transaction): AsyncResult<Transaction | null, ApplyPaymentUpdateError> => {
        if (!transaction) return AsyncResult.from(ok(null));

        const matches =
          transaction.totalInCents === update.amountInCents &&
          transaction.currency === update.currency;
        if (!matches) return AsyncResult.from(err(paymentAmountMismatch(update.reference)));

        return this.settlement
          .settle(transaction, update.payment)
          .map((settled): Transaction | null => settled)
          .mapErr((error): ApplyPaymentUpdateError => error);
      });
  }
}
