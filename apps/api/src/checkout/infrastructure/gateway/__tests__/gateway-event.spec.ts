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
  it('accepts a correctly signed transaction update and returns the gateway payment id', () => {
    expect(verifyGatewayEvent(signedEvent(), secret)).toEqual({
      valid: true,
      gatewayTransactionId: '1234-1610641025-49201',
    });
  });

  it('rejects transaction updates whose signature does not cover id, status and amount', () => {
    const event = signedEvent();
    const { id, status } = event.data.transaction;
    const timestamp = event.timestamp;
    const checksum = createHash('sha256')
      .update(`${id}${status}${timestamp}${secret}`)
      .digest('hex');

    const partial = {
      ...event,
      signature: { properties: ['transaction.id', 'transaction.status'], checksum },
    };

    expect(verifyGatewayEvent(partial, secret)).toEqual({ valid: false });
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

    expect(verifyGatewayEvent(event, secret)).toEqual({ valid: true, gatewayTransactionId: null });
  });

  it('rejects signatures over missing or inherited properties', () => {
    const nested = signedEvent({
      signature: { properties: ['transaction.id.deep'], checksum: 'a'.repeat(64) },
    });
    const inherited = signedEvent({
      signature: { properties: ['transaction.constructor.name'], checksum: 'a'.repeat(64) },
    });

    expect(verifyGatewayEvent(nested, secret)).toEqual({ valid: false });
    expect(verifyGatewayEvent(inherited, secret)).toEqual({ valid: false });
  });
});
