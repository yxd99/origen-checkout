import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

export interface CheckoutItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export interface CheckoutState {
  item: CheckoutItem | null;
}

const initialState: CheckoutState = { item: null };

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState,
  reducers: {
    itemSelected(state, action: PayloadAction<CheckoutItem>) {
      state.item = action.payload;
    },
    quantityChanged(state, action: PayloadAction<number>) {
      if (state.item) state.item.quantity = action.payload;
    },
    checkoutReset() {
      return initialState;
    },
  },
});

export const { itemSelected, quantityChanged, checkoutReset } = checkoutSlice.actions;
export const checkoutReducer = checkoutSlice.reducer;
