import { TransactionStatus } from '@repo/shared';

import type { AppDispatch, RootState } from '../../../app/store';
import { checkoutApi } from '../../checkout/api/checkout.api';
import { selectPurchases } from './purchases.slice';

export const refreshPendingPurchases =
  () =>
  (dispatch: AppDispatch, getState: () => RootState): void => {
    selectPurchases(getState())
      .filter(({ status }) => status === TransactionStatus.Pending)
      .forEach(({ id, accessToken }) => {
        void dispatch(
          checkoutApi.endpoints.getTransaction.initiate(
            { id, accessToken },
            { subscribe: false, forceRefetch: true },
          ),
        );
      });
  };
