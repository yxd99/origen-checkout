import { beforeEach, describe, expect, it } from '@jest/globals';

import { checkoutRequest, checkoutWorld, FakeGateway } from '../../../../test/doubles/checkout';

describe('CreateTransactionUseCase', () => {
  let world: ReturnType<typeof checkoutWorld>;

  beforeEach(() => {
    world = checkoutWorld();
  });
  it('stores a PENDING transaction with the totals, reserves stock and charges the card', async () => {
    const result = await world.createTransaction.execute(checkoutRequest);

    expect(result.isOk() && result.value).toMatchObject({
      reference: 'ORD-TEST',
      status: 'PENDING',
      productId: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9b10',
      variantId: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9c03',
      productName: 'Café Sierra Nevada',
      variantLabel: '500 g · En grano',
      unitPriceInCents: 4_800_000,
      productAmountInCents: 9_600_000,
      baseFeeInCents: 200_000,
      deliveryFeeInCents: 1_000_000,
      totalInCents: 10_800_000,
      gatewayTransactionId: 'gw-1',
      cardLastFour: '4242',
    });
    expect(world.stock()).toBe(1);
    expect(world.gateway.requests[0]).toMatchObject({
      reference: 'ORD-TEST',
      amountInCents: 10_800_000,
      currency: 'COP',
      customerEmail: 'yesid@example.com',
      cardToken: 'tok_test_123',
      shipping: {
        recipientName: 'Yesid Hernandez',
        municipalityCode: '63001',
        city: 'Armenia',
        region: 'Quindío',
      },
    });
  });

  it('finalizes right away when the gateway answers with a final status', async () => {
    world.gateway.createReply = () => FakeGateway.payment('APPROVED');

    const result = await world.createTransaction.execute(checkoutRequest);

    expect(result.isOk() && result.value).toMatchObject({
      status: 'APPROVED',
      deliveryStatus: 'ASSIGNED',
    });
    expect(world.stock()).toBe(1);
  });

  it('keeps the transaction PENDING with the stock reserved when the gateway outcome is unknown', async () => {
    world.gateway.createReply = () => FakeGateway.failure('PAYMENT_GATEWAY_UNAVAILABLE');

    const result = await world.createTransaction.execute(checkoutRequest);

    expect(result.isOk() && result.value).toMatchObject({
      status: 'PENDING',
      gatewayTransactionId: null,
    });
    expect(world.stock()).toBe(1);
  });

  it('marks the transaction as ERROR and releases the stock when the gateway rejects it', async () => {
    world.gateway.createReply = () => FakeGateway.failure('PAYMENT_REJECTED');

    const result = await world.createTransaction.execute(checkoutRequest);

    expect(result.isOk() && result.value).toMatchObject({
      status: 'ERROR',
      statusMessage: 'PAYMENT_REJECTED message',
      deliveryStatus: 'CANCELLED',
    });
    expect(world.stock()).toBe(3);
  });

  it('rejects unknown variants, unknown cities and quantities above the stock without charging', async () => {
    const missing = await world.createTransaction.execute({
      ...checkoutRequest,
      variantId: '0193f1a2-7c4e-7a3b-9d10-000000000000',
    });
    const nowhere = await world.createTransaction.execute({
      ...checkoutRequest,
      delivery: { ...checkoutRequest.delivery, municipalityCode: '63999' },
    });
    const tooMany = await world.createTransaction.execute({ ...checkoutRequest, quantity: 4 });

    expect(missing.isErr() && missing.error.code).toBe('PRODUCT_VARIANT_NOT_FOUND');
    expect(nowhere.isErr() && nowhere.error.code).toBe('MUNICIPALITY_NOT_FOUND');
    expect(world.stock()).toBe(3);
    expect(tooMany.isErr() && tooMany.error.code).toBe('INSUFFICIENT_STOCK');
    expect(world.gateway.requests).toHaveLength(0);
  });

  it('returns the same transaction when the idempotency key is repeated', async () => {
    const first = await world.createTransaction.execute(checkoutRequest, 'key-1');
    const second = await world.createTransaction.execute(checkoutRequest, 'key-1');

    expect(second.isOk() && first.isOk() && second.value.id).toBe(first.isOk() && first.value.id);
    expect(world.gateway.requests).toHaveLength(1);
    expect(world.stock()).toBe(1);
  });

  it('reports PERSISTENCE_ERROR and keeps the reservation when saving the gateway payment fails', async () => {
    world.transactions.failing.add('attachGatewayPayment');

    const result = await world.createTransaction.execute(checkoutRequest);

    const [stored] = [...world.transactions.items.values()];
    expect(result.isErr() && result.error.code).toBe('PERSISTENCE_ERROR');
    expect(stored).toMatchObject({ status: 'PENDING', gatewayTransactionId: null });
    expect(world.stock()).toBe(1);
  });
});
