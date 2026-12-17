import { describe, expect, it } from '@jest/globals';

import { checkoutReducer, checkoutReset, itemSelected, quantityChanged } from '../checkout.slice';

const item = { productId: 'p-1', variantId: 'v-1', quantity: 2 };

describe('checkout slice', () => {
  it('starts without an item', () => {
    expect(checkoutReducer(undefined, { type: 'init' })).toEqual({ item: null });
  });

  it('remembers the chosen variant and quantity', () => {
    expect(checkoutReducer(undefined, itemSelected(item))).toEqual({ item });
  });

  it('changes the quantity of the chosen item', () => {
    const state = checkoutReducer({ item }, quantityChanged(5));

    expect(state.item?.quantity).toBe(5);
  });

  it('ignores a quantity change when nothing was chosen', () => {
    expect(checkoutReducer({ item: null }, quantityChanged(5))).toEqual({ item: null });
  });

  it('starts over after a purchase', () => {
    expect(checkoutReducer({ item }, checkoutReset())).toEqual({ item: null });
  });
});
