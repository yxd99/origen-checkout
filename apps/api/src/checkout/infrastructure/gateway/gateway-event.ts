import { createHash, timingSafeEqual } from 'node:crypto';

import { z } from 'zod';

import type { PaymentUpdate } from '../../domain/payment-gateway.js';
import { toGatewayPayment } from './gateway-transaction.js';

export type GatewayEventVerification =
  { valid: false } | { valid: true; update: PaymentUpdate | null };

const TRANSACTION_UPDATED = 'transaction.updated';

const eventSchema = z.object({
  event: z.string(),
  data: z.record(z.string(), z.unknown()),
  signature: z.object({
    properties: z.array(z.string()).min(1),
    checksum: z.string().regex(/^[0-9a-fA-F]{64}$/),
  }),
  timestamp: z.number().int(),
});

const transactionSchema = z.object({
  id: z.string().min(1),
  status: z.string(),
  status_message: z.string().nullish(),
  reference: z.string().min(1),
  amount_in_cents: z.number().int(),
  currency: z.string().length(3),
  payment_method: z
    .object({
      extra: z
        .object({ brand: z.string().optional(), last_four: z.string().optional() })
        .optional(),
    })
    .optional(),
});

function valueAt(data: Record<string, unknown>, path: string): string | null {
  const value = path
    .split('.')
    .reduce<unknown>(
      (node, key) =>
        node !== null && typeof node === 'object'
          ? (node as Record<string, unknown>)[key]
          : undefined,
      data,
    );
  return typeof value === 'string' || typeof value === 'number' ? String(value) : null;
}

function sameChecksum(expected: string, received: string): boolean {
  const left = Buffer.from(expected.toLowerCase());
  const right = Buffer.from(received.toLowerCase());
  return left.length === right.length && timingSafeEqual(left, right);
}

export function verifyGatewayEvent(body: unknown, secret: string): GatewayEventVerification {
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) return { valid: false };

  const { event, data, signature, timestamp } = parsed.data;
  const values = signature.properties.map((property) => valueAt(data, property));
  if (values.some((value) => value === null)) return { valid: false };

  const expected = createHash('sha256')
    .update(`${values.join('')}${timestamp}${secret}`)
    .digest('hex');
  if (!sameChecksum(expected, signature.checksum)) return { valid: false };

  if (event !== TRANSACTION_UPDATED) return { valid: true, update: null };

  const transaction = transactionSchema.safeParse(data['transaction']);
  if (!transaction.success) return { valid: false };

  return {
    valid: true,
    update: {
      reference: transaction.data.reference,
      amountInCents: transaction.data.amount_in_cents,
      currency: transaction.data.currency,
      payment: toGatewayPayment(transaction.data),
    },
  };
}
