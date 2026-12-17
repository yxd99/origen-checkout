import type { TransactionStatus } from '@repo/shared';

export const DeliveryStatus = {
  Pending: 'PENDING',
  Assigned: 'ASSIGNED',
  Cancelled: 'CANCELLED',
} as const;

export type DeliveryStatus = (typeof DeliveryStatus)[keyof typeof DeliveryStatus];

export const DELIVERY_STATUSES = Object.values(DeliveryStatus);

export interface DeliveryAddress {
  addressLine1: string;
  addressLine2?: string | undefined;
  municipalityCode: string;
  city: string;
  region: string;
  postalCode?: string | undefined;
  phoneNumber: string;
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
  gatewayTransactionId: string | null;
  cardBrand: string | null;
  cardLastFour: string | null;
  deliveryStatus: DeliveryStatus;
  fortune: string | null;
  createdAt: Date;
  finalizedAt: Date | null;
}
