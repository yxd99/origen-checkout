import { z } from 'zod';

import { detectCardBrand, isValidLuhn, sanitizeCardNumber } from '../card/card-number';
import { isCardExpired, parseExpiry } from '../card/expiry';

export const cardNumberSchema = z
  .string()
  .transform(sanitizeCardNumber)
  .refine(isValidLuhn, { message: 'Card number is invalid', abort: true })
  .refine((value) => detectCardBrand(value) !== null, {
    message: 'Only VISA and Mastercard are accepted',
  });

export const cardExpirySchema = z
  .string()
  .trim()
  .refine((value) => parseExpiry(value) !== null, { message: 'Use MM/YY format', abort: true })
  .refine((value) => !isCardExpired(parseExpiry(value)!), { message: 'Card is expired' });

/**
 * Card data as typed in the checkout form. It is only used client-side to tokenize the
 * card with the gateway; the raw card data never reaches our API.
 */
export const cardFormSchema = z.object({
  number: cardNumberSchema,
  holderName: z
    .string()
    .trim()
    .min(5, 'Enter the name as it appears on the card')
    .max(60, 'Name is too long')
    .regex(/^[\p{L} ]+$/u, 'Use letters only'),
  expiry: cardExpirySchema,
  cvc: z.string().regex(/^\d{3}$/, 'CVC must be 3 digits'),
});

export type CardForm = z.infer<typeof cardFormSchema>;
