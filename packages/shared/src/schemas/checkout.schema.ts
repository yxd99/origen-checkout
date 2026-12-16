import { z } from 'zod';

import { customerSchema } from './customer.schema';
import { deliverySchema } from './delivery.schema';

export const MAX_UNITS_PER_ORDER = 10;
export const MAX_INSTALLMENTS = 36;

export const paymentSchema = z.object({
  cardToken: z.string().startsWith('tok_', 'Invalid card token'),
  installments: z.number().int().min(1).max(MAX_INSTALLMENTS),
  acceptanceToken: z.string().min(1),
  personalDataAuthToken: z.string().min(1),
});

/** Body of the request that creates a transaction in our API. */
export const createTransactionSchema = z.object({
  productId: z.uuid(),
  quantity: z.number().int().min(1).max(MAX_UNITS_PER_ORDER),
  customer: customerSchema,
  delivery: deliverySchema,
  payment: paymentSchema,
});

export type PaymentDetails = z.infer<typeof paymentSchema>;
export type CreateTransactionRequest = z.infer<typeof createTransactionSchema>;
