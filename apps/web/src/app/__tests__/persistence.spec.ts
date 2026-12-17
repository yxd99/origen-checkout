import { afterEach, describe, expect, it, jest } from '@jest/globals';

import { approvedTransaction } from '../../../test/fixtures';
import { mockApi } from '../../../test/http';
import { checkoutApi } from '../../features/checkout/api/checkout.api';
import { itemSelected } from '../../features/checkout/model/checkout.slice';
import { purchasesCleared } from '../../features/purchases/model/purchases.slice';
import {
  CHECKOUT_STORAGE_KEY,
  followPurchases,
  loadCheckout,
  loadPurchases,
  persistCheckout,
  persistPurchases,
  PURCHASES_STORAGE_KEY,
} from '../persistence';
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

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

afterEach(() => {
  jest.restoreAllMocks();
});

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

const purchase = {
  id: 't-1',
  reference: 'ORD-1',
  productName: 'Café Sierra Nevada',
  variantLabel: '500 g · En grano',
  quantity: 2,
  totalInCents: 10_800_000,
  status: 'PENDING',
  createdAt: '2026-12-17T12:00:00.000Z',
  accessToken: 'token-1',
};

describe('purchase history persistence', () => {
  it('restores the saved purchases', () => {
    const storage = memoryStorage({
      [PURCHASES_STORAGE_KEY]: JSON.stringify({ items: [purchase] }),
    });

    expect(loadPurchases(storage)).toEqual({ items: [purchase] });
  });

  it('ignores missing, corrupt or tampered data', () => {
    expect(loadPurchases(memoryStorage())).toBeUndefined();
    expect(loadPurchases(memoryStorage({ [PURCHASES_STORAGE_KEY]: '{not json' }))).toBeUndefined();
    expect(
      loadPurchases(
        memoryStorage({
          [PURCHASES_STORAGE_KEY]: JSON.stringify({ items: [{ ...purchase, status: 'PAID' }] }),
        }),
      ),
    ).toBeUndefined();
    expect(
      loadPurchases(
        memoryStorage({
          [PURCHASES_STORAGE_KEY]: JSON.stringify({ items: [{ ...purchase, accessToken: '' }] }),
        }),
      ),
    ).toBeUndefined();
  });

  it('saves the purchases whenever they change', () => {
    const storage = memoryStorage();
    const store = makeStore({ purchases: { items: [purchase as never] } });
    persistPurchases(store, storage);

    store.dispatch(purchasesCleared());

    expect(JSON.parse(storage.data.get(PURCHASES_STORAGE_KEY)!)).toEqual({ items: [] });
  });

  describe('with two tabs open', () => {
    const read = (storage: ReturnType<typeof memoryStorage>) =>
      loadPurchases(storage)?.items.map(({ id, status }) => [id, status]);
    const openTab = (storage: ReturnType<typeof memoryStorage>) => {
      const saved = loadPurchases(storage);
      const store = makeStore(saved && { purchases: saved });
      persistPurchases(store, storage);
      return store;
    };
    const buy = async (store: ReturnType<typeof makeStore>, id: string) => {
      const body = { ...approvedTransaction, id, status: 'PENDING', fortune: null };
      mockApi({
        'POST /transactions': () => ({ status: 201, body: { ...body, accessToken: id } }),
      });
      await store.dispatch(
        checkoutApi.endpoints.createTransaction.initiate({
          body: {} as never,
          idempotencyKey: id,
        }),
      );
      await settle();
    };
    const refresh = async (store: ReturnType<typeof makeStore>, id: string) => {
      mockApi({ [`GET /transactions/${id}`]: () => ({ body: { ...approvedTransaction, id } }) });
      await store.dispatch(checkoutApi.endpoints.getTransaction.initiate({ id, accessToken: id }));
      await settle();
    };

    it('keeps the purchases made in both', async () => {
      const storage = memoryStorage();
      const first = openTab(storage);
      const second = openTab(storage);

      await buy(first, 'a');
      await buy(second, 'b');
      await refresh(first, 'a');

      expect(read(storage)).toEqual([
        ['b', 'PENDING'],
        ['a', 'APPROVED'],
      ]);
    });

    it('clears purchases made in the other one even if this one opened empty', async () => {
      const storage = memoryStorage();
      const first = openTab(storage);
      const second = openTab(storage);
      await buy(first, 'a');

      second.dispatch(purchasesCleared());
      await settle();

      expect(read(storage)).toEqual([]);
    });

    it('does not bring back a history cleared in the other one', async () => {
      const storage = memoryStorage();
      const first = openTab(storage);
      await buy(first, 'a');
      const second = openTab(storage);
      await buy(first, 'b');

      second.dispatch(purchasesCleared());
      await settle();
      await refresh(first, 'a');

      expect(read(storage)).toEqual([]);
    });
  });

  it('follows the purchases other tabs save or clear', () => {
    const storage = memoryStorage();
    const store = makeStore();
    persistPurchases(store, storage);
    const stop = followPurchases(store, storage, window);
    const changeElsewhere = (items: unknown[], key: string | null = PURCHASES_STORAGE_KEY) => {
      storage.setItem(PURCHASES_STORAGE_KEY, JSON.stringify({ items }));
      window.dispatchEvent(new StorageEvent('storage', { key }));
    };

    changeElsewhere([purchase]);
    expect(store.getState().purchases.items).toEqual([purchase]);
    expect(loadPurchases(storage)).toEqual({ items: [purchase] });

    changeElsewhere([], CHECKOUT_STORAGE_KEY);
    expect(store.getState().purchases.items).toEqual([purchase]);

    storage.data.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(store.getState().purchases.items).toEqual([]);

    stop();
    changeElsewhere([purchase]);
    expect(store.getState().purchases.items).toEqual([]);
  });

  it('keeps working when the browser refuses to store purchases', () => {
    const store = makeStore({ purchases: { items: [purchase as never] } });
    persistPurchases(store, {
      ...memoryStorage(),
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    });

    expect(() => store.dispatch(purchasesCleared())).not.toThrow();
  });
});
