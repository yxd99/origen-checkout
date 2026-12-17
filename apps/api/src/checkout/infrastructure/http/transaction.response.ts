import { ApiProperty } from '@nestjs/swagger';
import { TRANSACTION_STATUSES, TransactionStatus } from '@repo/shared';

import type { DeliveryStatus, Transaction } from '../../domain/transaction';
import { DELIVERY_STATUSES } from '../../domain/transaction';

export class TransactionResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ORD-MJ4K2Z1A-3F9C21' })
  reference!: string;

  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty({ format: 'uuid' })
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

  @ApiProperty({ example: 2 })
  quantity!: number;

  @ApiProperty({ example: 4_800_000 })
  unitPriceInCents!: number;

  @ApiProperty({ example: 9_600_000 })
  productAmountInCents!: number;

  @ApiProperty({ example: 200_000 })
  baseFeeInCents!: number;

  @ApiProperty({ example: 1_000_000 })
  deliveryFeeInCents!: number;

  @ApiProperty({ example: 10_800_000 })
  totalInCents!: number;

  @ApiProperty({ example: 'COP' })
  currency!: string;

  @ApiProperty({ enum: TRANSACTION_STATUSES })
  status!: TransactionStatus;

  @ApiProperty({ type: String, nullable: true })
  statusMessage!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'VISA' })
  cardBrand!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '4242' })
  cardLastFour!: string | null;

  @ApiProperty({ enum: DELIVERY_STATUSES })
  deliveryStatus!: DeliveryStatus;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Las mejores ideas aparecen entre el primer y el segundo sorbo.',
    description:
      'Fortune cookie phrase assigned to the purchase; only returned once the payment is APPROVED',
  })
  fortune!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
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
