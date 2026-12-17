import type { TransactionStatus } from '@repo/shared';
import { TRANSACTION_STATUSES } from '@repo/shared';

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

const isTransactionStatus = (status: string): status is TransactionStatus =>
  (TRANSACTION_STATUSES as readonly string[]).includes(status);

export function toGatewayPayment(data: GatewayTransactionData): GatewayPayment {
  return {
    id: data.id,
    status: isTransactionStatus(data.status) ? data.status : 'PENDING',
    statusMessage: data.status_message ?? null,
    cardBrand: data.payment_method?.extra?.brand ?? null,
    cardLastFour: data.payment_method?.extra?.last_four ?? null,
  };
}
