import type { PersistenceError } from '../../shared/domain/domain-error.js';
import { AsyncResult, err, ok } from '../../shared/domain/result.js';
import type { PaymentAmountMismatchError } from '../domain/checkout.errors.js';
import { paymentAmountMismatch } from '../domain/checkout.errors.js';
import type {
  GatewayPayment,
  PaymentGateway,
  PaymentGatewayError,
} from '../domain/payment-gateway.js';
import type { Transaction } from '../domain/transaction.js';
import type { TransactionRepository } from '../domain/transaction.repository.js';
import type { PaymentSettlement } from './payment-settlement.js';

export type ApplyPaymentUpdateError =
  | PaymentAmountMismatchError
  | PersistenceError
  | Extract<PaymentGatewayError, { code: 'PAYMENT_GATEWAY_UNAVAILABLE' }>;

type Outcome = AsyncResult<Transaction | null, ApplyPaymentUpdateError>;

export class ApplyPaymentUpdateUseCase {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly gateway: PaymentGateway,
    private readonly settlement: PaymentSettlement,
  ) {}

  execute(gatewayTransactionId: string): Outcome {
    return this.gateway
      .getPayment(gatewayTransactionId)
      .map((payment): GatewayPayment | null => payment)
      .orElse((error) =>
        error.code === 'PAYMENT_REJECTED'
          ? ok<GatewayPayment | null, ApplyPaymentUpdateError>(null)
          : err<GatewayPayment | null, ApplyPaymentUpdateError>(error),
      )
      .andThen((payment): Outcome => (payment ? this.apply(payment) : AsyncResult.from(ok(null))));
  }

  private apply(payment: GatewayPayment): Outcome {
    if (!payment.reference) return AsyncResult.from(ok(null));
    const reference = payment.reference;

    return this.transactions.findByReference(reference).andThen((transaction): Outcome => {
      if (!transaction) return AsyncResult.from(ok(null));

      const matches =
        transaction.totalInCents === payment.amountInCents &&
        transaction.currency === payment.currency;
      if (!matches) return AsyncResult.from(err(paymentAmountMismatch(reference)));

      return this.settlement
        .settle(transaction, payment)
        .map((settled): Transaction | null => settled)
        .mapErr((error): ApplyPaymentUpdateError => error);
    });
  }
}
