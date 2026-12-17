import { isTransactionStatus, TransactionStatus } from '@repo/shared';

import type { GatewayPayment } from '../../domain/payment-gateway.js';

export interface GatewayTransactionData {
  id: string;
  status: string;
  status_message?: string | null;
  reference?: string;
  amount_in_cents?: number;
  currency?: string;
  payment_method?: { extra?: { brand?: string; last_four?: string } };
}

export function toGatewayPayment(data: GatewayTransactionData): GatewayPayment {
  return {
    id: data.id,
    reference: data.reference ?? null,
    amountInCents: data.amount_in_cents ?? null,
    currency: data.currency ?? null,
    status: isTransactionStatus(data.status) ? data.status : TransactionStatus.Pending,
    statusMessage: data.status_message ?? null,
    cardBrand: data.payment_method?.extra?.brand ?? null,
    cardLastFour: data.payment_method?.extra?.last_four ?? null,
  };
}
