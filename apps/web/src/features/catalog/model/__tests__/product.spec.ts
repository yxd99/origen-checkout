import { describe, expect, it } from '@jest/globals';

import { coffee, grinder } from '../../../../../test/fixtures';
import { availabilityLabel, isLowStock, presentationSummary } from '../product';

describe('presentationSummary', () => {
  it('lists the distinct values of the first option in order', () => {
    expect(presentationSummary(coffee)).toBe('250 g · 500 g');
  });

  it('returns null for a product sold in a single presentation', () => {
    expect(presentationSummary(grinder)).toBeNull();
  });
});

describe('availabilityLabel', () => {
  it('counts the units available', () => {
    expect(availabilityLabel(40)).toBe('40 disponibles');
  });

  it('warns when few units are left', () => {
    expect(availabilityLabel(5)).toBe('Quedan 5');
    expect(availabilityLabel(1)).toBe('Queda 1');
    expect(isLowStock(5)).toBe(true);
    expect(isLowStock(6)).toBe(false);
  });

  it('says the product is sold out', () => {
    expect(availabilityLabel(0)).toBe('Agotado');
  });
});
