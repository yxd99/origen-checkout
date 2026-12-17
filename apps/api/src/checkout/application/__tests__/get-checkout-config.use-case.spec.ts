import { describe, expect, it } from '@jest/globals';

import { checkoutFees, FakeGateway } from '../../../../test/doubles/checkout.js';
import { GetCheckoutConfigUseCase } from '../get-checkout-config.use-case.js';

const fees = checkoutFees;

describe('GetCheckoutConfigUseCase', () => {
  const gateway = new FakeGateway();
  it('combines the fees, the public key and the acceptance documents', async () => {
    const useCase = new GetCheckoutConfigUseCase(gateway, { ...fees, publicKey: 'pub_test' });

    const result = await useCase.execute();

    expect(result.isOk() && result.value).toEqual({
      publicKey: 'pub_test',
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
    const useCase = new GetCheckoutConfigUseCase(gateway, { ...fees, publicKey: 'pub_test' });

    const result = await useCase.execute();

    expect(result.isErr() && result.error.code).toBe('PAYMENT_GATEWAY_UNAVAILABLE');
  });
});
