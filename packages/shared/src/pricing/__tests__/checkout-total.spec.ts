import { describe, expect, it } from '@jest/globals';

import { calculateCheckoutTotal } from '../checkout-total';

describe('calculateCheckoutTotal', () => {
  it('adds product amount, base fee and delivery fee', () => {
    expect(
      calculateCheckoutTotal({
        unitPriceInCents: 15_000_000,
        quantity: 2,
        baseFeeInCents: 300_000,
        deliveryFeeInCents: 1_200_000,
      }),
    ).toEqual({
      productAmountInCents: 30_000_000,
      baseFeeInCents: 300_000,
      deliveryFeeInCents: 1_200_000,
      totalInCents: 31_500_000,
    });
  });

  it('rejects a non positive or fractional quantity', () => {
    const input = { unitPriceInCents: 100, baseFeeInCents: 0, deliveryFeeInCents: 0 };
    expect(() => calculateCheckoutTotal({ ...input, quantity: 0 })).toThrow(RangeError);
    expect(() => calculateCheckoutTotal({ ...input, quantity: 1.5 })).toThrow(RangeError);
  });

  it('rejects negative or fractional amounts', () => {
    const input = { unitPriceInCents: 100, quantity: 1, baseFeeInCents: 0, deliveryFeeInCents: 0 };
    expect(() => calculateCheckoutTotal({ ...input, unitPriceInCents: -1 })).toThrow(RangeError);
    expect(() => calculateCheckoutTotal({ ...input, baseFeeInCents: 0.5 })).toThrow(RangeError);
  });
});
