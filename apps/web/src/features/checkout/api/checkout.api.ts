import type { CreateTransactionRequest, TransactionStatus } from '@repo/shared';

import { api } from '../../../shared/api/api';

export interface CheckoutConfig {
  publicKey: string;
  gatewayBaseUrl: string;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  acceptanceToken: string;
  acceptancePermalink: string;
  personalDataAuthToken: string;
  personalDataAuthPermalink: string;
}

export interface Transaction {
  id: string;
  reference: string;
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string | null;
  quantity: number;
  unitPriceInCents: number;
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
  currency: string;
  status: TransactionStatus;
  statusMessage: string | null;
  cardBrand: string | null;
  cardLastFour: string | null;
  deliveryStatus: string;
  fortune: string | null;
  createdAt: string;
  finalizedAt: string | null;
}

export interface CreatedTransaction extends Transaction {
  accessToken: string;
}

export interface TransactionLookup {
  id: string;
  accessToken: string;
}

export const TRANSACTION_TOKEN_HEADER = 'X-Transaction-Token';

export interface CreateTransactionArgs {
  body: CreateTransactionRequest;
  idempotencyKey: string;
}

export const checkoutApi = api.injectEndpoints({
  endpoints: (build) => ({
    getCheckoutConfig: build.query<CheckoutConfig, void>({
      query: () => '/checkout/config',
    }),
    getTransaction: build.query<Transaction, TransactionLookup>({
      query: ({ id, accessToken }) => ({
        url: `/transactions/${encodeURIComponent(id)}`,
        headers: { [TRANSACTION_TOKEN_HEADER]: accessToken },
      }),
    }),
    createTransaction: build.mutation<CreatedTransaction, CreateTransactionArgs>({
      query: ({ body, idempotencyKey }) => ({
        url: '/transactions',
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    }),
  }),
});

export const { useGetCheckoutConfigQuery, useGetTransactionQuery, useCreateTransactionMutation } =
  checkoutApi;
