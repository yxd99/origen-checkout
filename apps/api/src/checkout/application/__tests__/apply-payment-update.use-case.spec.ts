import { beforeEach, describe, expect, it } from '@jest/globals';

import { checkoutRequest, checkoutWorld, FakeGateway } from '../../../../test/doubles/checkout.js';
import { ApplyPaymentUpdateUseCase } from '../apply-payment-update.use-case.js';
import { PaymentSettlement } from '../payment-settlement.js';

describe('ApplyPaymentUpdateUseCase', () => {
  let world: ReturnType<typeof checkoutWorld>;
  let applyUpdate: ApplyPaymentUpdateUseCase;

  const stored = () => [...world.transactions.items.values()][0];

  beforeEach(async () => {
    world = checkoutWorld();
    world.gateway.createReply = () => FakeGateway.failure('PAYMENT_GATEWAY_UNAVAILABLE');
    await world.createTransaction.execute(checkoutRequest);
    applyUpdate = new ApplyPaymentUpdateUseCase(
      world.transactions,
      world.gateway,
      new PaymentSettlement(world.transactions, () => new Date('2026-12-16T12:01:00Z')),
    );
  });

  it('settles the order from the payment read back from the gateway, not from the event', async () => {
    world.gateway.getReply = () => FakeGateway.payment('APPROVED', { id: 'gw-9' });

    const result = await applyUpdate.execute('gw-9');

    expect(result.isOk() && result.value).toMatchObject({
      status: 'APPROVED',
      gatewayTransactionId: 'gw-9',
      deliveryStatus: 'ASSIGNED',
    });
  });

  it('releases the stock when the gateway reports the payment as declined', async () => {
    world.gateway.getReply = () => FakeGateway.payment('DECLINED');

    await applyUpdate.execute('gw-1');

    expect(world.stock()).toBe(3);
  });

  it('ignores payments the gateway does not know or that belong to no order', async () => {
    world.gateway.getReply = () => FakeGateway.failure('PAYMENT_REJECTED');
    const unknownPayment = await applyUpdate.execute('gw-404');
    world.gateway.getReply = () => FakeGateway.payment('APPROVED', { reference: 'ORD-OTHER' });
    const otherOrder = await applyUpdate.execute('gw-1');
    world.gateway.getReply = () => FakeGateway.payment('APPROVED', { reference: null });
    const noReference = await applyUpdate.execute('gw-1');

    for (const result of [unknownPayment, otherOrder, noReference]) {
      expect(result.isOk() && result.value).toBeNull();
    }
    expect(stored()?.status).toBe('PENDING');
  });

  it('rejects payments whose amount or currency do not match the order', async () => {
    world.gateway.getReply = () => FakeGateway.payment('APPROVED', { amountInCents: 100 });
    const wrongAmount = await applyUpdate.execute('gw-1');
    world.gateway.getReply = () => FakeGateway.payment('APPROVED', { currency: 'USD' });
    const wrongCurrency = await applyUpdate.execute('gw-1');

    expect(wrongAmount.isErr() && wrongAmount.error.code).toBe('PAYMENT_AMOUNT_MISMATCH');
    expect(wrongCurrency.isErr() && wrongCurrency.error.code).toBe('PAYMENT_AMOUNT_MISMATCH');
    expect(stored()?.status).toBe('PENDING');
  });

  it('ignores a payment from another attempt once the order is bound to a gateway payment', async () => {
    world.gateway.getReply = () => FakeGateway.payment('PENDING', { id: 'gw-approved' });
    await applyUpdate.execute('gw-approved');
    world.gateway.getReply = () => FakeGateway.payment('DECLINED', { id: 'gw-old-attempt' });

    const result = await applyUpdate.execute('gw-old-attempt');

    expect(result.isOk() && result.value).toMatchObject({
      status: 'PENDING',
      gatewayTransactionId: 'gw-approved',
    });
    expect(world.stock()).toBe(1);
  });

  it('does not change transactions that are already final', async () => {
    world.gateway.getReply = () => FakeGateway.payment('APPROVED');
    await applyUpdate.execute('gw-1');
    world.gateway.getReply = () => FakeGateway.payment('DECLINED');

    const result = await applyUpdate.execute('gw-1');

    expect(result.isOk() && result.value?.status).toBe('APPROVED');
    expect(world.stock()).toBe(1);
  });

  it('propagates gateway outages and storage failures so the gateway retries the event', async () => {
    world.gateway.getReply = () => FakeGateway.failure('PAYMENT_GATEWAY_UNAVAILABLE');
    const outage = await applyUpdate.execute('gw-1');
    world.gateway.getReply = () => FakeGateway.payment('APPROVED');
    world.transactions.failing.add('finalize');
    const storage = await applyUpdate.execute('gw-1');

    expect(outage.isErr() && outage.error.code).toBe('PAYMENT_GATEWAY_UNAVAILABLE');
    expect(storage.isErr() && storage.error.code).toBe('PERSISTENCE_ERROR');
  });
});
