import { describe, expect, it } from '@jest/globals';

import { isCardExpired, parseExpiry } from '../expiry';

describe('parseExpiry', () => {
  it('parses MM/YY into month and full year', () => {
    expect(parseExpiry('08/29')).toEqual({ month: 8, year: 2029 });
  });

  it('returns null for malformed values', () => {
    expect(parseExpiry('8/29')).toBeNull();
    expect(parseExpiry('13/29')).toBeNull();
    expect(parseExpiry('00/29')).toBeNull();
    expect(parseExpiry('0829')).toBeNull();
  });
});

describe('isCardExpired', () => {
  const now = new Date(2026, 11, 16);

  it('is not expired during the expiry month', () => {
    expect(isCardExpired({ month: 12, year: 2026 }, now)).toBe(false);
  });

  it('is expired after the expiry month', () => {
    expect(isCardExpired({ month: 11, year: 2026 }, now)).toBe(true);
  });

  it('is not expired in a future year', () => {
    expect(isCardExpired({ month: 1, year: 2027 }, now)).toBe(false);
  });
});
