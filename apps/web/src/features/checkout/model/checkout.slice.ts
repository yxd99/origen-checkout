import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

import { purchasesCleared } from '../../purchases/model/purchases.slice';

export interface CheckoutItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export interface ContactDetails {
  fullName: string;
  email: string;
  phoneNumber: string;
  departmentCode: string;
  municipalityCode: string;
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
}

export interface CheckoutState {
  item: CheckoutItem | null;
  contact: ContactDetails | null;
  transactionId: string | null;
  paymentAttemptKey: string | null;
}

const initialState: CheckoutState = {
  item: null,
  contact: null,
  transactionId: null,
  paymentAttemptKey: null,
};

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState,
  reducers: {
    itemSelected(state, action: PayloadAction<CheckoutItem>) {
      state.item = action.payload;
      state.transactionId = null;
      state.paymentAttemptKey = null;
    },
    quantityChanged(state, action: PayloadAction<number>) {
      if (!state.item) return;
      state.item.quantity = action.payload;
      state.paymentAttemptKey = null;
    },
    contactSaved(state, action: PayloadAction<ContactDetails>) {
      state.contact = action.payload;
    },
    transactionCreated(state, action: PayloadAction<string>) {
      state.transactionId = action.payload;
      state.paymentAttemptKey = null;
    },
    paymentAttemptStarted(state, action: PayloadAction<string>) {
      state.paymentAttemptKey = action.payload;
    },
    paymentFailed(state) {
      state.transactionId = null;
      state.paymentAttemptKey = null;
    },
    paymentAttemptCleared(state) {
      state.paymentAttemptKey = null;
    },
    checkoutReset(state) {
      return { ...initialState, contact: state.contact };
    },
  },
  extraReducers: (builder) => {
    builder.addCase(purchasesCleared, (state) =>
      state.transactionId ? { ...initialState, contact: state.contact } : state,
    );
  },
});

export const {
  itemSelected,
  quantityChanged,
  contactSaved,
  transactionCreated,
  paymentAttemptStarted,
  paymentAttemptCleared,
  paymentFailed,
  checkoutReset,
} = checkoutSlice.actions;
export const checkoutReducer = checkoutSlice.reducer;
