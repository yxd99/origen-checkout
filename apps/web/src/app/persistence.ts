import { TRANSACTION_STATUSES } from '@repo/shared';
import { z } from 'zod';

import type { CheckoutState } from '../features/checkout/model/checkout.slice';
import type { PurchasesState } from '../features/purchases/model/purchases.slice';
import { MAX_PURCHASES, purchasesReplaced } from '../features/purchases/model/purchases.slice';
import type { AppStore, RootState } from './store';

export const CHECKOUT_STORAGE_KEY = 'checkout:v2';
export const PURCHASES_STORAGE_KEY = 'purchases:v1';

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

const checkoutSchema = z.object({
  item: z
    .object({
      productId: z.string(),
      variantId: z.string(),
      quantity: z.number().int().positive(),
    })
    .nullable(),
  contact: z
    .object({
      fullName: z.string(),
      email: z.string(),
      phoneNumber: z.string(),
      departmentCode: z.string(),
      municipalityCode: z.string(),
      addressLine1: z.string(),
      addressLine2: z.string(),
      postalCode: z.string(),
    })
    .nullable(),
  transactionId: z.string().nullable(),
  paymentAttemptKey: z.string().nullable().default(null),
});

const purchasesSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string(),
        reference: z.string(),
        productName: z.string(),
        variantLabel: z.string().nullable(),
        quantity: z.number().int().positive(),
        totalInCents: z.number().int().nonnegative(),
        status: z.enum(TRANSACTION_STATUSES),
        createdAt: z.string(),
        accessToken: z.string().min(1),
      }),
    )
    .max(MAX_PURCHASES),
});

const load = <T>(storage: KeyValueStorage, key: string, schema: z.ZodType<T>): T | undefined => {
  try {
    const raw = storage.getItem(key);
    if (raw === null) return undefined;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};

const mergePurchases = (
  stored: PurchasesState | undefined,
  previous: PurchasesState,
  current: PurchasesState,
): PurchasesState => {
  if (current.items.length === 0) return current;
  const storedItems = stored?.items ?? [];
  const storedIds = new Set(storedItems.map(({ id }) => id));
  const previousIds = new Set(previous.items.map(({ id }) => id));
  const changed = current.items.filter((item) => !previous.items.includes(item));
  const changedById = new Map(changed.map((item) => [item.id, item]));
  const created = changed.filter(({ id }) => !previousIds.has(id) && !storedIds.has(id));
  const updated = storedItems.map((item) => changedById.get(item.id) ?? item);
  return { items: [...created, ...updated].slice(0, MAX_PURCHASES) };
};

const persist = <T>(
  store: AppStore,
  storage: KeyValueStorage,
  key: string,
  select: (state: RootState) => T,
  toStored: (previous: T, current: T) => T = (_, current) => current,
): (() => void) => {
  let previous = select(store.getState());
  return store.subscribe(() => {
    const current = select(store.getState());
    if (current === previous) return;
    const before = previous;
    previous = current;
    try {
      storage.setItem(key, JSON.stringify(toStored(before, current)));
    } catch {
      return;
    }
  });
};

export const loadCheckout = (storage: KeyValueStorage): CheckoutState | undefined =>
  load(storage, CHECKOUT_STORAGE_KEY, checkoutSchema);

export const persistCheckout = (store: AppStore, storage: KeyValueStorage): (() => void) =>
  persist(store, storage, CHECKOUT_STORAGE_KEY, (state) => state.checkout);

export const loadPurchases = (storage: KeyValueStorage): PurchasesState | undefined =>
  load(storage, PURCHASES_STORAGE_KEY, purchasesSchema);

export const persistPurchases = (store: AppStore, storage: KeyValueStorage): (() => void) =>
  persist(
    store,
    storage,
    PURCHASES_STORAGE_KEY,
    (state) => state.purchases,
    (previous, current) => mergePurchases(loadPurchases(storage), previous, current),
  );

export const followPurchases = (
  store: AppStore,
  storage: KeyValueStorage,
  source: Pick<Window, 'addEventListener' | 'removeEventListener'>,
): (() => void) => {
  const follow = ({ key }: StorageEvent) => {
    if (key !== null && key !== PURCHASES_STORAGE_KEY) return;
    store.dispatch(purchasesReplaced(loadPurchases(storage)?.items ?? []));
  };
  source.addEventListener('storage', follow);
  return () => source.removeEventListener('storage', follow);
};
