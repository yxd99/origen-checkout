export interface CheckoutTotalInput {
  unitPriceInCents: number;
  quantity: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
}

export interface CheckoutTotal {
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
}

function assertAmount(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer amount in cents`);
  }
}

/**
 * Computes the payment summary. Amounts are integers in cents, the unit the
 * payment gateway expects, so no floating point rounding is involved.
 */
export function calculateCheckoutTotal(input: CheckoutTotalInput): CheckoutTotal {
  if (!Number.isInteger(input.quantity) || input.quantity < 1) {
    throw new RangeError('quantity must be a positive integer');
  }
  assertAmount('unitPriceInCents', input.unitPriceInCents);
  assertAmount('baseFeeInCents', input.baseFeeInCents);
  assertAmount('deliveryFeeInCents', input.deliveryFeeInCents);

  const productAmountInCents = input.unitPriceInCents * input.quantity;
  return {
    productAmountInCents,
    baseFeeInCents: input.baseFeeInCents,
    deliveryFeeInCents: input.deliveryFeeInCents,
    totalInCents: productAmountInCents + input.baseFeeInCents + input.deliveryFeeInCents,
  };
}
