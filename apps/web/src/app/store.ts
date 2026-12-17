import { combineReducers, configureStore } from '@reduxjs/toolkit';

import { checkoutReducer } from '../features/checkout/model/checkout.slice';
import { purchasesReducer } from '../features/purchases/model/purchases.slice';
import { api } from '../shared/api/api';

const rootReducer = combineReducers({
  [api.reducerPath]: api.reducer,
  checkout: checkoutReducer,
  purchases: purchasesReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

export const makeStore = (preloadedState?: Partial<RootState>) =>
  configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];
