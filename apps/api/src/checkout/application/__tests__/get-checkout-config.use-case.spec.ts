import { describe, expect, it } from '@jest/globals';

import { checkoutFees, FakeGateway } from '../../../../test/doubles/checkout';
import { GetCheckoutConfigUseCase } from '../get-checkout-config.use-case';

const settings = {
  ...checkoutFees,
  publicKey: 'pub_test',
  gatewayBaseUrl: 'https://sandbox.gateway.test/v1',
};

describe('GetCheckoutConfigUseCase', () => {
  const gateway = new FakeGateway();
  it('combines the fees, the tokenization settings and the acceptance documents', async () => {
    const useCase = new GetCheckoutConfigUseCase(gateway, settings);

    const result = await useCase.execute();

    expect(result.isOk() && result.value).toEqual({
      publicKey: 'pub_test',
      gatewayBaseUrl: 'https://sandbox.gateway.test/v1',
      baseFeeInCents: 200_000,
      deliveryFeeInCents: 1_000_000,
      acceptanceToken: 'acc',
      acceptancePermalink: 'https://terms.test',
      personalDataAuthToken: 'pda',
      personalDataAuthPermalink: 'https://data.test',
    });
  });

  it('propagates gateway failures', async () => {
    gateway.acceptanceReply = () => FakeGateway.failure('PAYMENT_GATEWAY_UNAVAILABLE') as never;
    const useCase = new GetCheckoutConfigUseCase(gateway, settings);

    const result = await useCase.execute();

    expect(result.isErr() && result.error.code).toBe('PAYMENT_GATEWAY_UNAVAILABLE');
  });
});
