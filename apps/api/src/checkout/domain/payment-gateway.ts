import type { TransactionStatus } from '@repo/shared';

import type { DomainError } from '../../shared/domain/domain-error.js';
import type { AsyncResult } from '../../shared/domain/result.js';

export const PAYMENT_GATEWAY = Symbol('PaymentGateway');

export interface AcceptanceTokens {
  acceptanceToken: string;
  acceptancePermalink: string;
  personalDataAuthToken: string;
  personalDataAuthPermalink: string;
}

export interface ShippingDetails {
  recipientName: string;
  addressLine1: string;
  addressLine2?: string | undefined;
  city: string;
  region: string;
  postalCode?: string | undefined;
  phoneNumber: string;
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
  status: TransactionStatus;
  statusMessage: string | null;
  cardBrand: string | null;
  cardLastFour: string | null;
}

export interface PaymentUpdate {
  reference: string;
  amountInCents: number;
  currency: string;
  payment: GatewayPayment;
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
