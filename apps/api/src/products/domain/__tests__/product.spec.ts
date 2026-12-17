import { describe, expect, it } from '@jest/globals';

import { coffee, filters } from '../../../../test/doubles/products';
import { fromPriceInCents, totalStock, variantLabel } from '../product';

describe('fromPriceInCents', () => {
  it('returns the price of the cheapest variant', () => {
    expect(fromPriceInCents(coffee)).toBe(2_600_000);
  });

  it('returns the only price of a single-variant product', () => {
    expect(fromPriceInCents(filters)).toBe(3_200_000);
  });
});

describe('totalStock', () => {
  it('adds the stock of every variant', () => {
    expect(totalStock(coffee)).toBe(77);
  });
});

describe('variantLabel', () => {
  it('joins the option values in order', () => {
    expect(variantLabel(coffee.variants[2]!)).toBe('500 g · En grano');
  });

  it('returns null for a variant without options', () => {
    expect(variantLabel(filters.variants[0]!)).toBeNull();
  });
});
