import { describe, expect, it } from '@jest/globals';

import { cardFormSchema } from '../card.schema';

const validCard = {
  number: '4242 4242 4242 4242',
  holderName: 'Yesid Hernandez',
  expiry: '12/30',
  cvc: '123',
};

describe('cardFormSchema', () => {
  it('accepts a valid VISA card and normalizes the number', () => {
    const result = cardFormSchema.safeParse(validCard);
    expect(result.success).toBe(true);
    expect(result.data?.number).toBe('4242424242424242');
  });

  it('rejects a number that fails the Luhn check', () => {
    const result = cardFormSchema.safeParse({ ...validCard, number: '4242424242424241' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('Card number is invalid');
  });

  it('rejects unsupported brands', () => {
    const result = cardFormSchema.safeParse({ ...validCard, number: '378282246310005' });
    expect(result.error?.issues[0]?.message).toBe('Only VISA and Mastercard are accepted');
  });

  it('rejects an expired card', () => {
    const result = cardFormSchema.safeParse({ ...validCard, expiry: '01/20' });
    expect(result.error?.issues[0]?.message).toBe('Card is expired');
  });

  it('rejects a malformed expiry', () => {
    const result = cardFormSchema.safeParse({ ...validCard, expiry: '1/30' });
    expect(result.error?.issues[0]?.message).toBe('Use MM/YY format');
  });

  it('rejects a CVC that is not 3 digits', () => {
    expect(cardFormSchema.safeParse({ ...validCard, cvc: '12' }).success).toBe(false);
    expect(cardFormSchema.safeParse({ ...validCard, cvc: '12a' }).success).toBe(false);
  });

  it('rejects a short holder name or one with digits', () => {
    expect(cardFormSchema.safeParse({ ...validCard, holderName: 'Yes' }).success).toBe(false);
    expect(
      cardFormSchema.safeParse({ ...validCard, holderName: 'Yesid Hernandez 2' }).success,
    ).toBe(false);
  });
});
