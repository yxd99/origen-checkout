export type CardBrand = 'VISA' | 'MASTERCARD';

const MIN_CARD_LENGTH = 12;
const MAX_CARD_LENGTH = 19;

export function sanitizeCardNumber(value: string): string {
  return value.replace(/[\s-]/g, '');
}

export function isValidLuhn(cardNumber: string): boolean {
  if (!/^\d+$/.test(cardNumber)) return false;
  if (cardNumber.length < MIN_CARD_LENGTH || cardNumber.length > MAX_CARD_LENGTH) return false;

  let sum = 0;
  let shouldDouble = false;
  for (let index = cardNumber.length - 1; index >= 0; index -= 1) {
    let digit = Number(cardNumber[index]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

/**
 * Detects the brand from the leading digits, so it also works while the user is typing.
 * Mastercard uses the 51-55 and 2221-2720 ranges.
 */
export function detectCardBrand(cardNumber: string): CardBrand | null {
  const digits = sanitizeCardNumber(cardNumber);
  if (digits.startsWith('4')) return 'VISA';
  if (/^5[1-5]/.test(digits)) return 'MASTERCARD';

  if (digits.length >= 4) {
    const prefix = Number(digits.slice(0, 4));
    if (prefix >= 2221 && prefix <= 2720) return 'MASTERCARD';
  }
  return null;
}

export function maskCardNumber(cardNumber: string): string {
  return `•••• ${sanitizeCardNumber(cardNumber).slice(-4)}`;
}
