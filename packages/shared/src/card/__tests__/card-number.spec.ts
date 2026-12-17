import { describe, expect, it } from '@jest/globals';

import { detectCardBrand, isValidLuhn, maskCardNumber, sanitizeCardNumber } from '../card-number';

describe('sanitizeCardNumber', () => {
  it('removes spaces and dashes', () => {
    expect(sanitizeCardNumber('4242 4242-4242 4242')).toBe('4242424242424242');
  });
});

describe('isValidLuhn', () => {
  it.each(['4242424242424242', '4111111111111111', '5555555555554444', '2223003122003222'])(
    'accepts %s',
    (cardNumber) => {
      expect(isValidLuhn(cardNumber)).toBe(true);
    },
  );

  it('rejects a number with a wrong check digit', () => {
    expect(isValidLuhn('4242424242424241')).toBe(false);
  });

  it('rejects non numeric or too short input', () => {
    expect(isValidLuhn('4242abcd42424242')).toBe(false);
    expect(isValidLuhn('4')).toBe(false);
  });
});

describe('detectCardBrand', () => {
  it('detects VISA', () => {
    expect(detectCardBrand('4242424242424242')).toBe('VISA');
  });

  it.each(['5105105105105100', '5555555555554444', '2221000000000009', '2720999999999996'])(
    'detects MASTERCARD for %s',
    (cardNumber) => {
      expect(detectCardBrand(cardNumber)).toBe('MASTERCARD');
    },
  );

  it('detects the brand from a partial number while typing', () => {
    expect(detectCardBrand('4')).toBe('VISA');
    expect(detectCardBrand('53')).toBe('MASTERCARD');
  });

  it('returns null for unsupported brands', () => {
    expect(detectCardBrand('378282246310005')).toBeNull();
    expect(detectCardBrand('2721000000000000')).toBeNull();
    expect(detectCardBrand('')).toBeNull();
  });
});

describe('maskCardNumber', () => {
  it('keeps only the last four digits', () => {
    expect(maskCardNumber('4242 4242 4242 4242')).toBe('•••• 4242');
  });
});
