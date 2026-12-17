import { afterEach, describe, expect, it, jest } from '@jest/globals';

import { approvedTransaction } from '../../../../../test/fixtures';
import { mockApi } from '../../../../../test/http';
import { makeStore } from '../../../../app/store';
import type { Transaction } from '../../../checkout/api/checkout.api';
import { checkoutApi } from '../../../checkout/api/checkout.api';
import { purchasesCleared, selectPurchases } from '../purchases.slice';

const pending: Transaction = { ...approvedTransaction, status: 'PENDING', fortune: null };
const ACCESS_TOKEN = 'token-of-pending';

const toPurchase = (transaction: Transaction) => ({
  id: transaction.id,
  reference: transaction.reference,
  productName: transaction.productName,
  variantLabel: transaction.variantLabel,
  quantity: transaction.quantity,
  totalInCents: transaction.totalInCents,
  status: transaction.status,
  createdAt: transaction.createdAt,
  accessToken: ACCESS_TOKEN,
});

const createIn = async (store: ReturnType<typeof makeStore>, transaction: Transaction) => {
  const body = { ...transaction, accessToken: ACCESS_TOKEN };
  mockApi({ 'POST /transactions': () => ({ status: 201, body }) });
  await store.dispatch(
    checkoutApi.endpoints.createTransaction.initiate({
      body: {} as never,
      idempotencyKey: crypto.randomUUID(),
    }),
  );
  jest.restoreAllMocks();
};

const fetchIn = async (store: ReturnType<typeof makeStore>, body: { id: string }) => {
  mockApi({ [`GET /transactions/${body.id}`]: () => ({ body }) });
  await store.dispatch(
    checkoutApi.endpoints.getTransaction.initiate({ id: body.id, accessToken: ACCESS_TOKEN }),
  );
  jest.restoreAllMocks();
};

afterEach(() => {
  jest.restoreAllMocks();
});

describe('purchases slice', () => {
  it('records each purchase this browser creates, newest first, without card data', async () => {
    const store = makeStore();
    const older = { ...pending, id: 'older', reference: 'ORD-OLDER' };

    await createIn(store, older);
    await createIn(store, pending);

    expect(selectPurchases(store.getState())).toEqual([toPurchase(pending), toPurchase(older)]);
  });

  it('updates the status of a recorded purchase when it is fetched again, keeping its token', async () => {
    const store = makeStore();
    await createIn(store, pending);

    await fetchIn(store, approvedTransaction);

    expect(selectPurchases(store.getState())).toEqual([toPurchase(approvedTransaction)]);
  });

  it('ignores transactions this browser did not create', async () => {
    const store = makeStore();

    await fetchIn(store, approvedTransaction);

    expect(selectPurchases(store.getState())).toEqual([]);
  });

  it('keeps only the 50 most recent purchases', async () => {
    const store = makeStore({
      purchases: {
        items: Array.from({ length: 50 }, (_, index) => ({
          ...toPurchase(pending),
          id: `old-${index}`,
        })),
      },
    });

    await createIn(store, pending);

    const purchases = selectPurchases(store.getState());
    expect(purchases).toHaveLength(50);
    expect(purchases[0]!.id).toBe(pending.id);
    expect(purchases.at(-1)!.id).toBe('old-48');
  });

  it('forgets every purchase when the history is cleared', async () => {
    const store = makeStore();
    await createIn(store, pending);

    store.dispatch(purchasesCleared());

    expect(selectPurchases(store.getState())).toEqual([]);
  });
});
