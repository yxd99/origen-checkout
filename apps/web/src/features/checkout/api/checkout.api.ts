import { api } from '../../../shared/api/api';

export interface CheckoutConfig {
  publicKey: string;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  acceptanceToken: string;
  acceptancePermalink: string;
  personalDataAuthToken: string;
  personalDataAuthPermalink: string;
}

export const checkoutApi = api.injectEndpoints({
  endpoints: (build) => ({
    getCheckoutConfig: build.query<CheckoutConfig, void>({
      query: () => '/checkout/config',
    }),
  }),
});

export const { useGetCheckoutConfigQuery } = checkoutApi;
