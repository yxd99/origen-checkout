import { beforeEach, describe, expect, it } from '@jest/globals';

import { checkoutRequest, checkoutWorld, FakeGateway } from '../../../../test/doubles/checkout.js';
import type { PaymentUpdate } from '../../domain/payment-gateway.js';
import { ApplyPaymentUpdateUseCase } from '../apply-payment-update.use-case.js';
import { PaymentSettlement } from '../payment-settlement.js';

describe('ApplyPaymentUpdateUseCase', () => {
  let world: ReturnType<typeof checkoutWorld>;
  let applyUpdate: ApplyPaymentUpdateUseCase;

  const update = (overrides: Partial<PaymentUpdate> = {}): PaymentUpdate => ({
    reference: 'ORD-TEST',
    amountInCents: 10_800_000,
    currency: 'COP',
    payment: {
      id: 'gw-9',
      status: 'APPROVED',
      statusMessage: null,
      cardBrand: 'VISA',
      cardLastFour: '4242',
    },
    ...overrides,
  });

  beforeEach(async () => {
    world = checkoutWorld();
    world.gateway.createReply = () => FakeGateway.failure('PAYMENT_GATEWAY_UNAVAILABLE');
    await world.createTransaction.execute(checkoutRequest);
    applyUpdate = new ApplyPaymentUpdateUseCase(
      world.transactions,
      new PaymentSettlement(world.transactions, () => new Date('2026-12-16T12:01:00Z')),
    );
  });

  it('settles the matching PENDING transaction and stores the gateway payment', async () => {
    const result = await applyUpdate.execute(update());

    expect(result.isOk() && result.value).toMatchObject({
      status: 'APPROVED',
      gatewayTransactionId: 'gw-9',
      deliveryStatus: 'ASSIGNED',
    });
  });

  it('releases the stock when the update declines the payment', async () => {
    await applyUpdate.execute(
      update({ payment: { ...update().payment, status: 'DECLINED', statusMessage: 'Declined' } }),
    );

    expect(world.stock()).toBe(3);
  });

  it('ignores updates for unknown references', async () => {
    const result = await applyUpdate.execute(update({ reference: 'ORD-OTHER' }));

    expect(result.isOk() && result.value).toBeNull();
  });

  it('rejects updates whose amount or currency do not match the order', async () => {
    const wrongAmount = await applyUpdate.execute(update({ amountInCents: 100 }));
    const wrongCurrency = await applyUpdate.execute(update({ currency: 'USD' }));

    expect(wrongAmount.isErr() && wrongAmount.error.code).toBe('PAYMENT_AMOUNT_MISMATCH');
    expect(wrongCurrency.isErr() && wrongCurrency.error.code).toBe('PAYMENT_AMOUNT_MISMATCH');
    expect([...world.transactions.items.values()][0]?.status).toBe('PENDING');
  });

  it('does not change transactions that are already final', async () => {
    await applyUpdate.execute(update());

    const result = await applyUpdate.execute(
      update({ payment: { ...update().payment, status: 'DECLINED' } }),
    );

    expect(result.isOk() && result.value?.status).toBe('APPROVED');
    expect(world.stock()).toBe(1);
  });

  it('propagates PERSISTENCE_ERROR so the gateway retries the event', async () => {
    world.transactions.failing.add('finalize');

    const result = await applyUpdate.execute(update());

    expect(result.isErr() && result.error.code).toBe('PERSISTENCE_ERROR');
  });
});
