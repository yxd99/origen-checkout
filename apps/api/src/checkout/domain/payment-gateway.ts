import type { TransactionStatus } from '@repo/shared';

import type { DomainError } from '../../shared/domain/domain-error';
import type { AsyncResult } from '../../shared/domain/result';
import type { DeliveryAddress } from './transaction';

export const PAYMENT_GATEWAY = Symbol('PaymentGateway');

export interface AcceptanceTokens {
  acceptanceToken: string;
  acceptancePermalink: string;
  personalDataAuthToken: string;
  personalDataAuthPermalink: string;
}

export interface ShippingDetails extends DeliveryAddress {
  recipientName: string;
}

export interface CardPaymentRequest {
  reference: string;
  amountInCents: number;
  currency: string;
  customerEmail: string;
  cardToken: string;
  installments: number;
  acceptanceToken: string;
  personalDataAuthToken: string;
  customer: { fullName: string; phoneNumber: string };
  shipping: ShippingDetails;
}

export interface GatewayPayment {
  id: string;
  reference: string | null;
  amountInCents: number | null;
  currency: string | null;
  status: TransactionStatus;
  statusMessage: string | null;
  cardBrand: string | null;
  cardLastFour: string | null;
}

export type PaymentGatewayError =
  DomainError<'PAYMENT_GATEWAY_UNAVAILABLE'> | DomainError<'PAYMENT_REJECTED'>;

export interface PaymentGateway {
  getAcceptanceTokens(): AsyncResult<AcceptanceTokens, PaymentGatewayError>;
  createCardPayment(request: CardPaymentRequest): AsyncResult<GatewayPayment, PaymentGatewayError>;
  getPayment(id: string): AsyncResult<GatewayPayment, PaymentGatewayError>;
  findPaymentByReference(
    reference: string,
  ): AsyncResult<GatewayPayment | null, PaymentGatewayError>;
}

export const paymentGatewayUnavailable = (): Extract<
  PaymentGatewayError,
  { code: 'PAYMENT_GATEWAY_UNAVAILABLE' }
> => ({
  code: 'PAYMENT_GATEWAY_UNAVAILABLE',
  message: 'The payment gateway is not available, try again later',
});
