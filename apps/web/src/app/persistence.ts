import { z } from 'zod';

import type { CheckoutState } from '../features/checkout/model/checkout.slice';
import type { AppStore } from './store';

export const CHECKOUT_STORAGE_KEY = 'checkout:v2';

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

export function loadCheckout(storage: KeyValueStorage): CheckoutState | undefined {
  try {
    const raw = storage.getItem(CHECKOUT_STORAGE_KEY);
    if (raw === null) return undefined;
    const parsed = checkoutSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export function persistCheckout(store: AppStore, storage: KeyValueStorage): () => void {
  let previous = store.getState().checkout;
  return store.subscribe(() => {
    const current = store.getState().checkout;
    if (current === previous) return;
    previous = current;
    try {
      storage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(current));
    } catch {
      return;
    }
  });
}
