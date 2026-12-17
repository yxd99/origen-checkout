import { describe, expect, it } from '@jest/globals';
import type { TransactionStatus } from '@repo/shared';

import type { Transaction } from '../../../domain/transaction';
import { TransactionResponse } from '../transaction.response';

const transaction = (status: TransactionStatus): Transaction => ({
  id: '0193f1a2-0000-7000-8000-000000000001',
  reference: 'ORD-TEST',
  productId: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9b10',
  variantId: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9c03',
  productName: 'Café Sierra Nevada',
  variantLabel: '500 g · En grano',
  quantity: 1,
  unitPriceInCents: 4_800_000,
  productAmountInCents: 4_800_000,
  baseFeeInCents: 200_000,
  deliveryFeeInCents: 1_000_000,
  totalInCents: 6_000_000,
  currency: 'COP',
  status,
  statusMessage: null,
  gatewayTransactionId: 'gw-1',
  cardBrand: 'VISA',
  cardLastFour: '4242',
  deliveryStatus: 'PENDING',
  fortune: 'Las mejores ideas aparecen entre el primer y el segundo sorbo.',
  createdAt: new Date('2026-12-17T12:00:00Z'),
  finalizedAt: null,
});

describe('TransactionResponse', () => {
  it('reveals the fortune only once the payment is approved', () => {
    expect(TransactionResponse.from(transaction('APPROVED')).fortune).toBe(
      'Las mejores ideas aparecen entre el primer y el segundo sorbo.',
    );
    for (const status of ['PENDING', 'DECLINED', 'VOIDED', 'ERROR'] as const) {
      expect(TransactionResponse.from(transaction(status)).fortune).toBeNull();
    }
  });

  it('never exposes the gateway transaction id', () => {
    expect(TransactionResponse.from(transaction('APPROVED'))).not.toHaveProperty(
      'gatewayTransactionId',
    );
  });
});
