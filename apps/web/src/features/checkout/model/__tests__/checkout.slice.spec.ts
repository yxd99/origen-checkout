import { describe, expect, it } from '@jest/globals';

import { contact } from '../../../../../test/fixtures';
import type { CheckoutState } from '../checkout.slice';
import {
  checkoutReducer,
  checkoutReset,
  contactSaved,
  itemSelected,
  paymentFailed,
  paymentAttemptCleared,
  paymentAttemptStarted,
  quantityChanged,
  transactionCreated,
} from '../checkout.slice';

const item = { productId: 'p-1', variantId: 'v-1', quantity: 2 };
const empty: CheckoutState = {
  item: null,
  contact: null,
  transactionId: null,
  paymentAttemptKey: null,
};

describe('checkout slice', () => {
  it('starts empty', () => {
    expect(checkoutReducer(undefined, { type: 'init' })).toEqual(empty);
  });

  it('remembers the chosen variant and quantity', () => {
    expect(checkoutReducer(undefined, itemSelected(item)).item).toEqual(item);
  });

  it('forgets a previous transaction when a new item is chosen', () => {
    const state = checkoutReducer({ ...empty, transactionId: 't-1' }, itemSelected(item));

    expect(state.transactionId).toBeNull();
  });

  it('changes the quantity of the chosen item', () => {
    expect(checkoutReducer({ ...empty, item }, quantityChanged(5)).item?.quantity).toBe(5);
  });

  it('ignores a quantity change when nothing was chosen', () => {
    expect(checkoutReducer(empty, quantityChanged(5))).toEqual(empty);
  });

  it('keeps the contact and delivery details', () => {
    expect(checkoutReducer(empty, contactSaved(contact)).contact).toEqual(contact);
  });

  it('remembers the transaction being paid', () => {
    expect(checkoutReducer({ ...empty, item }, transactionCreated('t-1')).transactionId).toBe(
      't-1',
    );
  });

  it('starts over after a purchase but keeps the contact details for next time', () => {
    const state = checkoutReducer(
      { item, contact, transactionId: 't-1', paymentAttemptKey: 'key-1' },
      checkoutReset(),
    );

    expect(state).toEqual({ ...empty, contact });
  });

  it('remembers the payment attempt key so a retry after a refresh cannot charge twice', () => {
    expect(
      checkoutReducer({ ...empty, item }, paymentAttemptStarted('key-1')).paymentAttemptKey,
    ).toBe('key-1');
  });

  it('forgets the payment attempt once the transaction exists or the attempt failed for good', () => {
    const paying = { ...empty, item, paymentAttemptKey: 'key-1' };

    expect(checkoutReducer(paying, transactionCreated('t-1')).paymentAttemptKey).toBeNull();
    expect(checkoutReducer(paying, paymentAttemptCleared()).paymentAttemptKey).toBeNull();
  });

  it('starts a new payment attempt when the order changes', () => {
    const paying = { ...empty, item, paymentAttemptKey: 'key-1' };

    expect(checkoutReducer(paying, itemSelected(item)).paymentAttemptKey).toBeNull();
    expect(checkoutReducer(paying, quantityChanged(3)).paymentAttemptKey).toBeNull();
  });

  it('keeps the order but forgets the failed transaction so the customer can pay again', () => {
    const state = checkoutReducer(
      { item, contact, transactionId: 't-1', paymentAttemptKey: 'key-1' },
      paymentFailed(),
    );

    expect(state).toEqual({ item, contact, transactionId: null, paymentAttemptKey: null });
  });
});
