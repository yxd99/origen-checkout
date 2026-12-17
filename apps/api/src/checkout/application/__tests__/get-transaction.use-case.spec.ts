import { beforeEach, describe, expect, it } from '@jest/globals';

import { checkoutRequest, checkoutWorld, FakeGateway } from '../../../../test/doubles/checkout.js';
import { GetTransactionUseCase } from '../get-transaction.use-case.js';
import { PaymentSettlement } from '../payment-settlement.js';

describe('GetTransactionUseCase', () => {
  let world: ReturnType<typeof checkoutWorld>;
  let getTransaction: GetTransactionUseCase;
  let now: Date;

  beforeEach(() => {
    world = checkoutWorld();
    now = new Date('2026-12-16T12:01:00Z');
    getTransaction = new GetTransactionUseCase(
      world.transactions,
      world.gateway,
      new PaymentSettlement(world.transactions, () => now),
    );
  });
  it('syncs a PENDING transaction with the gateway and applies its final status', async () => {
    const created = await world.createTransaction.execute(checkoutRequest);
    const id = created.isOk() ? created.value.id : '';
    world.gateway.getReply = () => FakeGateway.payment('DECLINED');

    const result = await getTransaction.execute(id);

    expect(result.isOk() && result.value).toMatchObject({
      status: 'DECLINED',
      deliveryStatus: 'CANCELLED',
    });
    expect(world.stock()).toBe(3);
  });

  it('keeps the stored status when the gateway is still processing or unavailable', async () => {
    const created = await world.createTransaction.execute(checkoutRequest);
    const id = created.isOk() ? created.value.id : '';

    world.gateway.getReply = () => FakeGateway.payment('PENDING');
    const processing = await getTransaction.execute(id);
    world.gateway.getReply = () => FakeGateway.failure('PAYMENT_GATEWAY_UNAVAILABLE');
    const unavailable = await getTransaction.execute(id);

    expect(processing.isOk() && processing.value.status).toBe('PENDING');
    expect(unavailable.isOk() && unavailable.value.status).toBe('PENDING');
  });

  it('does not call the gateway for final transactions', async () => {
    world.gateway.createReply = () => FakeGateway.payment('APPROVED');
    const created = await world.createTransaction.execute(checkoutRequest);
    world.gateway.getReply = () => {
      throw new Error('should not be called');
    };

    const result = await getTransaction.execute(created.isOk() ? created.value.id : '');

    expect(result.isOk() && result.value.status).toBe('APPROVED');
  });

  it('reconciles by reference a PENDING transaction that never got a gateway id', async () => {
    world.gateway.createReply = () => FakeGateway.failure('PAYMENT_GATEWAY_UNAVAILABLE');
    const created = await world.createTransaction.execute(checkoutRequest);
    world.gateway.byReferenceReply = () => FakeGateway.payment('APPROVED');

    const result = await getTransaction.execute(created.isOk() ? created.value.id : '');

    expect(result.isOk() && result.value).toMatchObject({
      status: 'APPROVED',
      gatewayTransactionId: 'gw-1',
      deliveryStatus: 'ASSIGNED',
    });
  });

  it('expires an orphan PENDING transaction the gateway never received', async () => {
    world.gateway.createReply = () => FakeGateway.failure('PAYMENT_GATEWAY_UNAVAILABLE');
    const created = await world.createTransaction.execute(checkoutRequest);
    const id = created.isOk() ? created.value.id : '';

    const fresh = await getTransaction.execute(id);
    now = new Date('2026-12-16T12:15:00Z');
    const expired = await getTransaction.execute(id);

    expect(fresh.isOk() && fresh.value.status).toBe('PENDING');
    expect(expired.isOk() && expired.value).toMatchObject({
      status: 'ERROR',
      deliveryStatus: 'CANCELLED',
    });
    expect(world.stock()).toBe(3);
  });

  it('answers TRANSACTION_NOT_FOUND for unknown ids', async () => {
    const result = await getTransaction.execute('0193f1a2-0000-7000-8000-999999999999');

    expect(result.isErr() && result.error.code).toBe('TRANSACTION_NOT_FOUND');
  });

  it('propagates PERSISTENCE_ERROR when the final status cannot be saved', async () => {
    const created = await world.createTransaction.execute(checkoutRequest);
    world.transactions.failing.add('finalize');

    const result = await getTransaction.execute(created.isOk() ? created.value.id : '');

    expect(result.isErr() && result.error.code).toBe('PERSISTENCE_ERROR');
  });
});
