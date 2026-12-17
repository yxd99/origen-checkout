import { describe, expect, it } from '@jest/globals';

import { formatCop } from '../money';

describe('formatCop', () => {
  it('formats cents as Colombian pesos without decimals', () => {
    expect(formatCop(4_800_000)).toBe('$\u00a048.000');
    expect(formatCop(10_800_000)).toBe('$\u00a0108.000');
  });

  it('formats zero and values above a million', () => {
    expect(formatCop(0)).toBe('$\u00a00');
    expect(formatCop(150_000_000)).toBe('$\u00a01.500.000');
  });
});
