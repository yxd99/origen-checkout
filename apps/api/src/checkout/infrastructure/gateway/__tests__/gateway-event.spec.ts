import { createHash } from 'node:crypto';

import { describe, expect, it } from '@jest/globals';

import { verifyGatewayEvent } from '../gateway-event.js';

const secret = 'test_events_secret';

function signedEvent(overrides: Record<string, unknown> = {}) {
  const transaction = {
    id: '1234-1610641025-49201',
    amount_in_cents: 6_000_000,
    reference: 'ORD-TEST',
    currency: 'COP',
    status: 'APPROVED',
    status_message: null,
    payment_method: { extra: { brand: 'VISA', last_four: '4242' } },
  };
  const timestamp = 1_530_291_411;
  const checksum = createHash('sha256')
    .update(
      `${transaction.id}${transaction.status}${transaction.amount_in_cents}${timestamp}${secret}`,
    )
    .digest('hex')
    .toUpperCase();
  return {
    event: 'transaction.updated',
    data: { transaction },
    environment: 'test',
    signature: {
      properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
      checksum,
    },
    timestamp,
    sent_at: '2026-12-16T12:00:00.000Z',
    ...overrides,
  };
}

describe('verifyGatewayEvent', () => {
  it('accepts a correctly signed transaction update and maps it to a payment update', () => {
    expect(verifyGatewayEvent(signedEvent(), secret)).toEqual({
      valid: true,
      update: {
        reference: 'ORD-TEST',
        amountInCents: 6_000_000,
        currency: 'COP',
        payment: {
          id: '1234-1610641025-49201',
          status: 'APPROVED',
          statusMessage: null,
          cardBrand: 'VISA',
          cardLastFour: '4242',
        },
      },
    });
  });

  it('rejects events whose values were tampered with', () => {
    const event = signedEvent();
    event.data.transaction.status = 'DECLINED';

    expect(verifyGatewayEvent(event, secret)).toEqual({ valid: false });
  });

  it('rejects events signed with another secret or with a malformed shape', () => {
    expect(verifyGatewayEvent(signedEvent(), 'other_secret')).toEqual({ valid: false });
    expect(verifyGatewayEvent({ event: 'transaction.updated' }, secret)).toEqual({ valid: false });
    expect(
      verifyGatewayEvent(
        signedEvent({ signature: { properties: ['transaction.missing'], checksum: 'abc' } }),
        secret,
      ),
    ).toEqual({ valid: false });
  });

  it('acknowledges signed events that are not transaction updates without an update', () => {
    const event = signedEvent({ event: 'nequi_token.updated' });

    expect(verifyGatewayEvent(event, secret)).toEqual({ valid: true, update: null });
  });

  it('rejects signatures over missing nested values and transactions without a reference', () => {
    const nested = signedEvent({
      signature: { properties: ['transaction.id.deep'], checksum: 'a'.repeat(64) },
    });
    const withoutReference = signedEvent();
    const { reference: _reference, ...transaction } = withoutReference.data.transaction;

    expect(verifyGatewayEvent(nested, secret)).toEqual({ valid: false });
    expect(verifyGatewayEvent({ ...withoutReference, data: { transaction } }, secret)).toEqual({
      valid: false,
    });
  });
});
