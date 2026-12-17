import type { TransactionStatus } from '@repo/shared';

export type DeliveryStatus = 'PENDING' | 'ASSIGNED' | 'CANCELLED';

export type FinalTransactionStatus = Exclude<TransactionStatus, 'PENDING'>;

export interface Transaction {
  id: string;
  reference: string;
  productId: string;
  quantity: number;
  unitPriceInCents: number;
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
  currency: string;
  status: TransactionStatus;
  statusMessage: string | null;
  gatewayTransactionId: string | null;
  cardBrand: string | null;
  cardLastFour: string | null;
  deliveryStatus: DeliveryStatus;
  createdAt: Date;
  finalizedAt: Date | null;
}
