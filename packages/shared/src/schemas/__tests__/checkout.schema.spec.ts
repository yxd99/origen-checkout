import { describe, expect, it } from '@jest/globals';

import { createTransactionSchema } from '../checkout.schema';
import { customerSchema } from '../customer.schema';
import { deliverySchema } from '../delivery.schema';

const customer = {
  fullName: 'Yesid Hernandez',
  email: 'yesid@example.com',
  phoneNumber: '3001234567',
};
const delivery = {
  addressLine1: 'Calle 10 # 20-30',
  municipalityCode: '63001',
  phoneNumber: '3001234567',
};

describe('customerSchema', () => {
  it('normalizes the email to lowercase', () => {
    const result = customerSchema.parse({ ...customer, email: ' Yesid@Example.COM ' });
    expect(result.email).toBe('yesid@example.com');
  });

  it('rejects an invalid email or phone number', () => {
    expect(customerSchema.safeParse({ ...customer, email: 'contact@' }).success).toBe(false);
    expect(customerSchema.safeParse({ ...customer, phoneNumber: '12345' }).success).toBe(false);
  });
});

describe('deliverySchema', () => {
  it('accepts an address without optional fields', () => {
    expect(deliverySchema.safeParse(delivery).success).toBe(true);
  });

  it('rejects a municipality code that is not in DIVIPOLA', () => {
    const result = deliverySchema.safeParse({ ...delivery, municipalityCode: '63999' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('Select a valid city');
  });

  it('rejects a short address line', () => {
    expect(deliverySchema.safeParse({ ...delivery, addressLine1: 'Cl 1' }).success).toBe(false);
  });
});

describe('createTransactionSchema', () => {
  const request = {
    variantId: '7f0c3a52-7d8e-4c1f-9a35-2f6f5d3c9b10',
    quantity: 1,
    customer,
    delivery,
    payment: {
      cardToken: 'tok_stagtest_5113_abc123',
      installments: 1,
      acceptanceToken: 'eyJhbGciOiJIUzI1NiJ9.acceptance',
      personalDataAuthToken: 'eyJhbGciOiJIUzI1NiJ9.personal',
    },
  };

  it('accepts a complete request', () => {
    expect(createTransactionSchema.safeParse(request).success).toBe(true);
  });

  it('rejects a quantity outside 1..10', () => {
    expect(createTransactionSchema.safeParse({ ...request, quantity: 0 }).success).toBe(false);
    expect(createTransactionSchema.safeParse({ ...request, quantity: 11 }).success).toBe(false);
  });

  it('rejects a card token without the tok_ prefix', () => {
    const payment = { ...request.payment, cardToken: '4242424242424242' };
    expect(createTransactionSchema.safeParse({ ...request, payment }).success).toBe(false);
  });

  it('rejects installments outside 1..36', () => {
    const payment = { ...request.payment, installments: 37 };
    expect(createTransactionSchema.safeParse({ ...request, payment }).success).toBe(false);
  });
});
