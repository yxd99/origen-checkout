import { describe, expect, it } from '@jest/globals';

import { coffee, grinder } from '../../../../../test/fixtures';
import { defaultVariant, findVariant, optionGroups, selectOption } from '../variants';

const [smallBeans, smallGround, largeBeans, largeGround] = coffee.variants;

describe('optionGroups', () => {
  it('groups option values by name in the order they appear', () => {
    expect(optionGroups(coffee)).toEqual([
      { name: 'Presentación', values: ['250 g', '500 g'] },
      { name: 'Molienda', values: ['En grano', 'Molido'] },
    ]);
  });

  it('has no groups for a single presentation product', () => {
    expect(optionGroups(grinder)).toEqual([]);
  });
});

describe('defaultVariant', () => {
  it('picks the first variant in stock', () => {
    const product = {
      ...coffee,
      variants: [{ ...smallBeans!, stock: 0 }, smallGround!, largeBeans!, largeGround!],
    };
    expect(defaultVariant(product)).toBe(smallGround);
  });

  it('falls back to the first variant when everything is sold out', () => {
    const product = { ...grinder, variants: [{ ...grinder.variants[0]!, stock: 0 }] };
    expect(defaultVariant(product)?.id).toBe(grinder.variants[0]!.id);
  });
});

describe('findVariant', () => {
  it('finds a variant by id', () => {
    expect(findVariant(coffee, largeGround!.id)).toBe(largeGround);
    expect(findVariant(coffee, 'unknown')).toBeUndefined();
  });
});

describe('selectOption', () => {
  it('keeps the other choices when one option changes', () => {
    expect(selectOption(coffee, smallGround!, 'Presentación', '500 g')).toBe(largeGround);
    expect(selectOption(coffee, largeGround!, 'Molienda', 'En grano')).toBe(largeBeans);
  });

  it('falls back to any variant with the chosen value when the combination does not exist', () => {
    const product = { ...coffee, variants: [smallBeans!, largeGround!] };
    expect(selectOption(product, smallBeans!, 'Presentación', '500 g')).toBe(largeGround);
  });

  it('keeps the current variant when no variant has the chosen value', () => {
    expect(selectOption(coffee, smallBeans!, 'Presentación', '1 kg')).toBe(smallBeans);
  });
});
