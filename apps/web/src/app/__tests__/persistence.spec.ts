import { describe, expect, it } from '@jest/globals';

import { itemSelected } from '../../features/checkout/model/checkout.slice';
import { CHECKOUT_STORAGE_KEY, loadCheckout, persistCheckout } from '../persistence';
import { makeStore } from '../store';

const item = { productId: 'p-1', variantId: 'v-1', quantity: 2 };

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
    const storage = memoryStorage({ [CHECKOUT_STORAGE_KEY]: JSON.stringify({ item }) });

    expect(loadCheckout(storage)).toEqual({ item });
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

    expect(JSON.parse(storage.data.get(CHECKOUT_STORAGE_KEY)!)).toEqual({ item });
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
});
