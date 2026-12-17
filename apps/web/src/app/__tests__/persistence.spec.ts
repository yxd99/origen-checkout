import { describe, expect, it } from '@jest/globals';

import { itemSelected } from '../../features/checkout/model/checkout.slice';
import { CHECKOUT_STORAGE_KEY, loadCheckout, persistCheckout } from '../persistence';
import { makeStore } from '../store';

const item = { productId: 'p-1', variantId: 'v-1', quantity: 2 };
const saved = { item, contact: null, transactionId: 't-1', paymentAttemptKey: 'key-1' };

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    data,
  };
};

describe('checkout persistence', () => {
  it('restores the saved checkout', () => {
    const storage = memoryStorage({ [CHECKOUT_STORAGE_KEY]: JSON.stringify(saved) });

    expect(loadCheckout(storage)).toEqual(saved);
  });

  it('ignores missing, corrupt or outdated data', () => {
    expect(loadCheckout(memoryStorage())).toBeUndefined();
    expect(loadCheckout(memoryStorage({ [CHECKOUT_STORAGE_KEY]: '{not json' }))).toBeUndefined();
    expect(
      loadCheckout(
        memoryStorage({ [CHECKOUT_STORAGE_KEY]: JSON.stringify({ item: { quantity: 'x' } }) }),
      ),
    ).toBeUndefined();
  });

  it('saves the checkout whenever it changes', () => {
    const storage = memoryStorage();
    const store = makeStore();
    persistCheckout(store, storage);

    store.dispatch(itemSelected(item));

    expect(JSON.parse(storage.data.get(CHECKOUT_STORAGE_KEY)!)).toEqual({
      item,
      contact: null,
      transactionId: null,
      paymentAttemptKey: null,
    });
  });

  it('keeps working when the browser refuses to store data', () => {
    const store = makeStore();
    persistCheckout(store, {
      ...memoryStorage(),
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    });

    expect(() => store.dispatch(itemSelected(item))).not.toThrow();
  });

  it('loads a checkout saved before payment attempts were remembered', () => {
    const storage = memoryStorage({
      [CHECKOUT_STORAGE_KEY]: JSON.stringify({ item, contact: null, transactionId: null }),
    });

    expect(loadCheckout(storage)).toEqual({
      item,
      contact: null,
      transactionId: null,
      paymentAttemptKey: null,
    });
  });
});
