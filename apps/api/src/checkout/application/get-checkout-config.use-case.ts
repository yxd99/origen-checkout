import type { AsyncResult } from '../../shared/domain/result';
import type { PaymentGateway, PaymentGatewayError } from '../domain/payment-gateway';
import type { CheckoutFees } from './create-transaction.use-case';

export interface CheckoutSettings extends CheckoutFees {
  publicKey: string;
  gatewayBaseUrl: string;
}

export interface CheckoutConfig extends CheckoutSettings {
  acceptanceToken: string;
  acceptancePermalink: string;
  personalDataAuthToken: string;
  personalDataAuthPermalink: string;
}

export class GetCheckoutConfigUseCase {
  constructor(
    private readonly gateway: PaymentGateway,
    private readonly settings: CheckoutSettings,
  ) {}

  execute(): AsyncResult<CheckoutConfig, PaymentGatewayError> {
    return this.gateway.getAcceptanceTokens().map((tokens) => ({ ...this.settings, ...tokens }));
  }
}
