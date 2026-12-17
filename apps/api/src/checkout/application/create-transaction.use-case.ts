import { randomBytes } from 'node:crypto';

import type { CreateTransactionRequest } from '@repo/shared';
import { calculateCheckoutTotal, findMunicipality, TransactionStatus } from '@repo/shared';

import type { ProductSelection } from '../../products/domain/product';
import { variantLabel } from '../../products/domain/product';
import type { ProductVariantNotFoundError } from '../../products/domain/product.errors';
import { productVariantNotFound } from '../../products/domain/product.errors';
import type { ProductRepository } from '../../products/domain/product.repository';
import type { PersistenceError } from '../../shared/domain/domain-error';
import type { AsyncResult, Result } from '../../shared/domain/result';
import { err, ok } from '../../shared/domain/result';
import type {
  IdempotencyConflictError,
  InsufficientStockError,
  MunicipalityNotFoundError,
} from '../domain/checkout.errors';
import { municipalityNotFound } from '../domain/checkout.errors';
import type { GatewayPayment, PaymentGateway } from '../domain/payment-gateway';
import type { DeliveryAddress, Transaction } from '../domain/transaction';
import type { TransactionRepository } from '../domain/transaction.repository';

export interface CheckoutFees {
  baseFeeInCents: number;
  deliveryFeeInCents: number;
}

export type CreateTransactionError =
  | ProductVariantNotFoundError
  | MunicipalityNotFoundError
  | InsufficientStockError
  | IdempotencyConflictError
  | PersistenceError;

type OrderError = ProductVariantNotFoundError | MunicipalityNotFoundError;

interface CheckoutOrder {
  selection: ProductSelection;
  delivery: DeliveryAddress;
}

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
      .findVariant(request.variantId)
      .andThen((selection) =>
        selection
          ? this.resolveDelivery(selection, request)
          : err<CheckoutOrder, OrderError>(productVariantNotFound(request.variantId)),
      )
      .andThen((order) =>
        idempotencyKey
          ? this.transactions
              .findByIdempotencyKey(idempotencyKey)
              .andThen((existing) =>
                existing ? ok(existing) : this.start(order, request, idempotencyKey),
              )
          : this.start(order, request, null),
      );
  }

  private resolveDelivery(
    selection: ProductSelection,
    request: CreateTransactionRequest,
  ): Result<CheckoutOrder, OrderError> {
    const municipality = findMunicipality(request.delivery.municipalityCode);
    if (!municipality) {
      return err(municipalityNotFound(request.delivery.municipalityCode));
    }
    return ok({
      selection,
      delivery: {
        ...request.delivery,
        municipalityCode: municipality.code,
        city: municipality.name,
        region: municipality.departmentName,
      },
    });
  }

  private start(
    { selection, delivery }: CheckoutOrder,
    request: CreateTransactionRequest,
    idempotencyKey: string | null,
  ): AsyncResult<Transaction, CreateTransactionError> {
    const { product, variant } = selection;
    const totals = calculateCheckoutTotal({
      unitPriceInCents: variant.priceInCents,
      quantity: request.quantity,
      ...this.fees,
    });

    return this.transactions
      .createPending({
        reference: this.nextReference(),
        idempotencyKey,
        productId: product.id,
        variantId: variant.id,
        productName: product.name,
        variantLabel: variantLabel(variant),
        quantity: request.quantity,
        unitPriceInCents: variant.priceInCents,
        currency: product.currency,
        customer: request.customer,
        delivery,
        ...totals,
      })
      .andThen((transaction) => this.charge(transaction, request, delivery));
  }

  private charge(
    transaction: Transaction,
    request: CreateTransactionRequest,
    delivery: DeliveryAddress,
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
        shipping: { recipientName: request.customer.fullName, ...delivery },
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
