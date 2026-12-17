import { createHash, timingSafeEqual } from 'node:crypto';

import { z } from 'zod';

export type GatewayEventVerification =
  { valid: false } | { valid: true; gatewayTransactionId: string | null };

const TRANSACTION_UPDATED = 'transaction.updated';

export const REQUIRED_SIGNED_PROPERTIES = [
  'transaction.id',
  'transaction.status',
  'transaction.amount_in_cents',
] as const;

const eventSchema = z.object({
  event: z.string(),
  data: z.record(z.string(), z.unknown()),
  signature: z.object({
    properties: z.array(z.string()).min(1),
    checksum: z.string().regex(/^[0-9a-fA-F]{64}$/),
  }),
  timestamp: z.number().int(),
});

function valueAt(data: Record<string, unknown>, path: string): string | null {
  const value = path
    .split('.')
    .reduce<unknown>(
      (node, key) =>
        node !== null && typeof node === 'object' && Object.hasOwn(node, key)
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

  if (event !== TRANSACTION_UPDATED) return { valid: true, gatewayTransactionId: null };

  const coversRequired = REQUIRED_SIGNED_PROPERTIES.every((property) =>
    signature.properties.includes(property),
  );
  if (!coversRequired) return { valid: false };

  return { valid: true, gatewayTransactionId: valueAt(data, 'transaction.id') };
}
