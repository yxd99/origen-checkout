import type { TransactionStatus } from '@repo/shared';
import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

import type { Transaction } from '../../checkout/api/checkout.api';
import { checkoutApi } from '../../checkout/api/checkout.api';

export interface Purchase {
  id: string;
  reference: string;
  productName: string;
  variantLabel: string | null;
  quantity: number;
  totalInCents: number;
  status: TransactionStatus;
  createdAt: string;
  accessToken: string;
}

export interface PurchasesState {
  items: Purchase[];
}

export const MAX_PURCHASES = 50;

const initialState: PurchasesState = { items: [] };

const toPurchase = (transaction: Transaction, accessToken: string): Purchase => ({
  id: transaction.id,
  reference: transaction.reference,
  productName: transaction.productName,
  variantLabel: transaction.variantLabel,
  quantity: transaction.quantity,
  totalInCents: transaction.totalInCents,
  status: transaction.status,
  createdAt: transaction.createdAt,
  accessToken,
});

const purchasesSlice = createSlice({
  name: 'purchases',
  initialState,
  reducers: {
    purchasesCleared: () => ({ items: [] }),
    purchasesReplaced: (_, { payload }: PayloadAction<Purchase[]>) => ({ items: payload }),
  },
  extraReducers: (builder) => {
    builder
      .addMatcher(checkoutApi.endpoints.createTransaction.matchFulfilled, (state, { payload }) => {
        const others = state.items.filter((purchase) => purchase.id !== payload.id);
        state.items = [toPurchase(payload, payload.accessToken), ...others].slice(0, MAX_PURCHASES);
      })
      .addMatcher(checkoutApi.endpoints.getTransaction.matchFulfilled, (state, { payload }) => {
        const known = state.items.findIndex((purchase) => purchase.id === payload.id);
        if (known >= 0) state.items[known] = toPurchase(payload, state.items[known]!.accessToken);
      });
  },
});

export const { purchasesCleared, purchasesReplaced } = purchasesSlice.actions;
export const purchasesReducer = purchasesSlice.reducer;

export const selectPurchases = (state: { purchases: PurchasesState }): Purchase[] =>
  state.purchases.items;

export const selectAccessToken = (
  state: { purchases: PurchasesState },
  transactionId: string,
): string | undefined =>
  state.purchases.items.find((purchase) => purchase.id === transactionId)?.accessToken;
