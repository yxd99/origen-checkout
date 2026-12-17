import { describe, expect, it } from '@jest/globals';

import { HmacTransactionAccess } from '../hmac-transaction-access';

const SECRET = 'a-test-secret-that-is-long-enough-123456';
const ID = '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9e01';
const OTHER_ID = '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9e02';

describe('HmacTransactionAccess', () => {
  const access = new HmacTransactionAccess(SECRET);

  it('issues the same url-safe token for a transaction every time', () => {
    const token = access.issue(ID);

    expect(token).toMatch(/^[\w-]{43}$/);
    expect(access.issue(ID)).toBe(token);
  });

  it('accepts only the token issued for that transaction', () => {
    expect(access.verify(ID, access.issue(ID))).toBe(true);
    expect(access.verify(ID, access.issue(OTHER_ID))).toBe(false);
  });

  it('rejects missing, malformed or tampered tokens', () => {
    const token = access.issue(ID);
    const tampered = `${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`;

    expect(access.verify(ID, undefined)).toBe(false);
    expect(access.verify(ID, '')).toBe(false);
    expect(access.verify(ID, 'short')).toBe(false);
    expect(access.verify(ID, tampered)).toBe(false);
  });

  it('rejects tokens signed with another secret', () => {
    const other = new HmacTransactionAccess('another-secret-that-is-long-enough-12345');

    expect(access.verify(ID, other.issue(ID))).toBe(false);
  });
});
