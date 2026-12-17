import { ApiProperty } from '@nestjs/swagger';
import { TRANSACTION_STATUSES, TransactionStatus } from '@repo/shared';

import type { Transaction } from '../../domain/transaction';
import { DELIVERY_STATUSES, DeliveryStatus } from '../../domain/transaction';

export class TransactionResponse {
  @ApiProperty({ format: 'uuid', description: 'Transaction id' })
  id!: string;

  @ApiProperty({
    example: 'ORD-MJ4K2Z1A-3F9C21',
    description: 'Order number shown to the customer',
  })
  reference!: string;

  @ApiProperty({ format: 'uuid', description: 'Product that was bought' })
  productId!: string;

  @ApiProperty({ format: 'uuid', description: 'Variant that was bought' })
  variantId!: string;

  @ApiProperty({
    example: 'Café Sierra Nevada',
    description: 'Product name when the order was placed',
  })
  productName!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '500 g · En grano',
    description: 'Chosen variant options; null for single-presentation products',
  })
  variantLabel!: string | null;

  @ApiProperty({ type: 'integer', example: 2, description: 'Units bought' })
  quantity!: number;

  @ApiProperty({
    type: 'integer',
    example: 4_800_000,
    description: 'Unit price when the order was placed, in cents',
  })
  unitPriceInCents!: number;

  @ApiProperty({
    type: 'integer',
    example: 9_600_000,
    description: 'Unit price × quantity, in cents',
  })
  productAmountInCents!: number;

  @ApiProperty({ type: 'integer', example: 200_000, description: 'Base fee, in cents' })
  baseFeeInCents!: number;

  @ApiProperty({ type: 'integer', example: 1_000_000, description: 'Delivery fee, in cents' })
  deliveryFeeInCents!: number;

  @ApiProperty({ type: 'integer', example: 10_800_000, description: 'Amount charged, in cents' })
  totalInCents!: number;

  @ApiProperty({ example: 'COP', description: 'ISO 4217 currency code' })
  currency!: string;

  @ApiProperty({
    enum: TRANSACTION_STATUSES,
    example: TransactionStatus.Approved,
    description: '`PENDING` until the gateway answers. Every other status is final',
  })
  status!: TransactionStatus;

  @ApiProperty({
    type: String,
    nullable: true,
    example: null,
    description: 'Reason given by the gateway when the payment is not approved',
  })
  statusMessage!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'VISA', description: 'Card brand' })
  cardBrand!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '4242',
    description: 'Last four card digits',
  })
  cardLastFour!: string | null;

  @ApiProperty({
    enum: DELIVERY_STATUSES,
    example: DeliveryStatus.Assigned,
    description: '`ASSIGNED` once the payment is approved, `CANCELLED` if it is not',
  })
  deliveryStatus!: DeliveryStatus;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Las mejores ideas aparecen entre el primer y el segundo sorbo.',
    description:
      'Fortune cookie phrase assigned to the purchase; only returned once the payment is APPROVED',
  })
  fortune!: string | null;

  @ApiProperty({ format: 'date-time', description: 'When the order was placed' })
  createdAt!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'When the payment reached a final status',
  })
  finalizedAt!: string | null;

  static from(transaction: Transaction): TransactionResponse {
    const {
      gatewayTransactionId: _gatewayTransactionId,
      createdAt,
      finalizedAt,
      fortune,
      ...rest
    } = transaction;
    return Object.assign(new TransactionResponse(), {
      ...rest,
      fortune: rest.status === TransactionStatus.Approved ? fortune : null,
      createdAt: createdAt.toISOString(),
      finalizedAt: finalizedAt?.toISOString() ?? null,
    });
  }
}

export class CreatedTransactionResponse extends TransactionResponse {
  @ApiProperty({
    example: 'q0J7m3Yh2b1kXcV9sT4uN8pR6wE5aZ0dF1gH2jK3lM4',
    description: 'Only returned on creation; required to read the transaction later',
  })
  accessToken!: string;

  static withAccessToken(
    transaction: Transaction,
    accessToken: string,
  ): CreatedTransactionResponse {
    return Object.assign(new CreatedTransactionResponse(), TransactionResponse.from(transaction), {
      accessToken,
    });
  }
}
