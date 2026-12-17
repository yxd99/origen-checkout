import { randomBytes } from 'node:crypto';

import type { CreateTransactionRequest } from '@repo/shared';
import { calculateCheckoutTotal, TransactionStatus } from '@repo/shared';

import type { Product } from '../../products/domain/product.js';
import type { ProductNotFoundError } from '../../products/domain/product.errors.js';
import { productNotFound } from '../../products/domain/product.errors.js';
import type { ProductRepository } from '../../products/domain/product.repository.js';
import type { PersistenceError } from '../../shared/domain/domain-error.js';
import type { AsyncResult } from '../../shared/domain/result.js';
import { err, ok } from '../../shared/domain/result.js';
import type {
  IdempotencyConflictError,
  InsufficientStockError,
} from '../domain/checkout.errors.js';
import type { GatewayPayment, PaymentGateway } from '../domain/payment-gateway.js';
import type { Transaction } from '../domain/transaction.js';
import type { TransactionRepository } from '../domain/transaction.repository.js';

export interface CheckoutFees {
  baseFeeInCents: number;
  deliveryFeeInCents: number;
}

export type CreateTransactionError =
  ProductNotFoundError | InsufficientStockError | IdempotencyConflictError | PersistenceError;

export const generateReference = (): string =>
  `ORD-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;

export class CreateTransactionUseCase {
  constructor(
    private readonly products: ProductRepository,
    private readonly transactions: TransactionRepository,
    private readonly gateway: PaymentGateway,
    private readonly fees: CheckoutFees,
    private readonly nextReference: () => string = generateReference,
  ) {}

  execute(
    request: CreateTransactionRequest,
    idempotencyKey?: string,
  ): AsyncResult<Transaction, CreateTransactionError> {
    return this.products
      .findById(request.productId)
      .andThen((product) =>
        product
          ? ok(product)
          : err<Product, ProductNotFoundError>(productNotFound(request.productId)),
      )
      .andThen((product) =>
        idempotencyKey
          ? this.transactions
              .findByIdempotencyKey(idempotencyKey)
              .andThen((existing) =>
                existing ? ok(existing) : this.start(product, request, idempotencyKey),
              )
          : this.start(product, request, null),
      );
  }

  private start(
    product: Product,
    request: CreateTransactionRequest,
    idempotencyKey: string | null,
  ): AsyncResult<Transaction, CreateTransactionError> {
    const totals = calculateCheckoutTotal({
      unitPriceInCents: product.priceInCents,
      quantity: request.quantity,
      ...this.fees,
    });

    return this.transactions
      .createPending({
        reference: this.nextReference(),
        idempotencyKey,
        productId: product.id,
        quantity: request.quantity,
        unitPriceInCents: product.priceInCents,
        currency: product.currency,
        customer: request.customer,
        delivery: request.delivery,
        ...totals,
      })
      .andThen((transaction) => this.charge(transaction, request));
  }

  private charge(
    transaction: Transaction,
    request: CreateTransactionRequest,
  ): AsyncResult<Transaction, PersistenceError> {
    return this.gateway
      .createCardPayment({
        reference: transaction.reference,
        amountInCents: transaction.totalInCents,
        currency: transaction.currency,
        customerEmail: request.customer.email,
        cardToken: request.payment.cardToken,
        installments: request.payment.installments,
        acceptanceToken: request.payment.acceptanceToken,
        personalDataAuthToken: request.payment.personalDataAuthToken,
        customer: {
          fullName: request.customer.fullName,
          phoneNumber: request.customer.phoneNumber,
        },
        shipping: { recipientName: request.customer.fullName, ...request.delivery },
      })
      .andThen((payment) => this.record(transaction.id, payment))
      .orElse((error) => {
        if (error.code === 'PERSISTENCE_ERROR') return err<Transaction, PersistenceError>(error);
        if (error.code === 'PAYMENT_GATEWAY_UNAVAILABLE') {
          return ok<Transaction, PersistenceError>(transaction);
        }
        return this.transactions.finalize(transaction.id, {
          status: TransactionStatus.Error,
          statusMessage: error.message,
        });
      });
  }

  private record(id: string, payment: GatewayPayment) {
    return this.transactions
      .attachGatewayPayment(id, {
        gatewayTransactionId: payment.id,
        cardBrand: payment.cardBrand,
        cardLastFour: payment.cardLastFour,
      })
      .andThen((transaction) =>
        payment.status === TransactionStatus.Pending
          ? ok<Transaction, PersistenceError>(transaction)
          : this.transactions.finalize(id, {
              status: payment.status,
              statusMessage: payment.statusMessage,
            }),
      );
  }
}
