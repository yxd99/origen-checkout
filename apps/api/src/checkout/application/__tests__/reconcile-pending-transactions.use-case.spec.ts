import { beforeEach, describe, expect, it } from '@jest/globals';

import { checkoutRequest, checkoutWorld, FakeGateway } from '../../../../test/doubles/checkout.js';
import { GetTransactionUseCase } from '../get-transaction.use-case.js';
import { PaymentSettlement } from '../payment-settlement.js';
import { ReconcilePendingTransactionsUseCase } from '../reconcile-pending-transactions.use-case.js';

describe('ReconcilePendingTransactionsUseCase', () => {
  let world: ReturnType<typeof checkoutWorld>;
  let now: Date;
  let reconcile: ReconcilePendingTransactionsUseCase;

  beforeEach(async () => {
    world = checkoutWorld();
    now = new Date('2026-12-16T12:00:30Z');
    const clock = () => now;
    const getTransaction = new GetTransactionUseCase(
      world.transactions,
      world.gateway,
      new PaymentSettlement(world.transactions, clock),
    );
    reconcile = new ReconcilePendingTransactionsUseCase(world.transactions, getTransaction, clock);
    world.gateway.createReply = () => FakeGateway.failure('PAYMENT_GATEWAY_UNAVAILABLE');
    await world.createTransaction.execute(checkoutRequest);
    world.gateway.byReferenceReply = () => FakeGateway.payment('APPROVED');
  });

  it('leaves recent PENDING transactions to the checkout flow', async () => {
    const result = await reconcile.execute();

    expect(result.isOk() && result.value).toEqual({ checked: 0, settled: 0 });
  });

  it('settles PENDING transactions older than a minute through the gateway', async () => {
    now = new Date('2026-12-16T12:02:00Z');

    const result = await reconcile.execute();

    expect(result.isOk() && result.value).toEqual({ checked: 1, settled: 1 });
    expect([...world.transactions.items.values()][0]?.status).toBe('APPROVED');
  });

  it('counts transactions the gateway is still processing as checked but not settled', async () => {
    now = new Date('2026-12-16T12:02:00Z');
    world.gateway.byReferenceReply = () => FakeGateway.payment('PENDING');

    const result = await reconcile.execute();

    expect(result.isOk() && result.value).toEqual({ checked: 1, settled: 0 });
  });

  it('propagates persistence errors when listing pending transactions', async () => {
    world.transactions.failing.add('findStalePending');

    const result = await reconcile.execute();

    expect(result.isErr() && result.error.code).toBe('PERSISTENCE_ERROR');
  });
});
