import { afterEach, describe, expect, it, jest } from '@jest/globals';

import type { PrismaService } from '../../../../shared/infrastructure/database/prisma.service';
import type { PendingTransactionDraft } from '../../../domain/transaction.repository';
import { PrismaTransactionRepository } from '../prisma-transaction.repository';

const transactionId = '0193f1a2-0000-7000-8000-000000000001';
const productId = '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9b10';
const variantId = '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9c03';

const draft: PendingTransactionDraft = {
  reference: 'ORD-TEST',
  idempotencyKey: 'key-1',
  productId,
  variantId,
  productName: 'Café Sierra Nevada',
  variantLabel: '500 g · En grano',
  quantity: 2,
  unitPriceInCents: 4_800_000,
  productAmountInCents: 9_600_000,
  baseFeeInCents: 200_000,
  deliveryFeeInCents: 1_000_000,
  totalInCents: 10_800_000,
  currency: 'COP',
  customer: { fullName: 'Yesid Hernandez', email: 'yesid@example.com', phoneNumber: '3001234567' },
  delivery: {
    addressLine1: 'Calle 10 # 20-30',
    municipalityCode: '63001',
    city: 'Armenia',
    region: 'Quindío',
    phoneNumber: '3001234567',
  },
};

const row = (overrides: Record<string, unknown> = {}) => ({
  id: transactionId,
  reference: 'ORD-TEST',
  idempotencyKey: 'key-1',
  productId,
  variantId,
  productName: 'Café Sierra Nevada',
  variantLabel: '500 g · En grano',
  customerId: 'customer-1',
  quantity: 2,
  unitPriceInCents: 4_800_000,
  productAmountInCents: 9_600_000,
  baseFeeInCents: 200_000,
  deliveryFeeInCents: 1_000_000,
  totalInCents: 10_800_000,
  currency: 'COP',
  status: 'PENDING',
  statusMessage: null,
  gatewayTransactionId: null,
  cardBrand: null,
  cardLastFour: null,
  createdAt: new Date('2026-12-16T12:00:00Z'),
  updatedAt: new Date('2026-12-16T12:00:00Z'),
  finalizedAt: null,
  delivery: { status: 'PENDING' },
  fortune: null,
  ...overrides,
});

type AsyncFn = jest.Mock<(args?: unknown) => Promise<unknown>>;

function fakeClient(
  options: {
    reserved?: number;
    settled?: number;
    stored?: object;
    fortunes?: { id: string }[];
  } = {},
) {
  const tx = {
    fortune: {
      findMany: jest.fn(
        async () => options.fortunes ?? [{ id: 'fortune-1' }, { id: 'fortune-2' }],
      ) as AsyncFn,
    },
    productVariant: {
      updateMany: jest.fn(async () => ({ count: options.reserved ?? 1 })) as AsyncFn,
      update: jest.fn(async () => ({})) as AsyncFn,
    },
    customer: { upsert: jest.fn(async () => ({ id: 'customer-1' })) as AsyncFn },
    transaction: {
      create: jest.fn(async () => row()) as AsyncFn,
      updateMany: jest.fn(async () => ({ count: options.settled ?? 1 })) as AsyncFn,
      findUniqueOrThrow: jest.fn(async () => options.stored ?? row()) as AsyncFn,
      findUnique: jest.fn(async () => row()) as AsyncFn,
      findMany: jest.fn(async () => [row()]) as AsyncFn,
      update: jest.fn(async () => row({ gatewayTransactionId: 'gw-1' })) as AsyncFn,
    },
    delivery: { update: jest.fn(async () => ({})) as AsyncFn },
  };
  const client = {
    ...tx,
    $transaction: jest.fn(async (work: (client: typeof tx) => Promise<unknown>) => work(tx)),
  };
  return { tx, repository: new PrismaTransactionRepository(client as unknown as PrismaService) };
}

describe('PrismaTransactionRepository', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reserves stock only when enough units are left, then stores customer, transaction and delivery', async () => {
    const { tx, repository } = fakeClient();

    const result = await repository.createPending(draft);

    expect(tx.productVariant.updateMany).toHaveBeenCalledWith({
      where: { id: variantId, stock: { gte: 2 } },
      data: { stock: { decrement: 2 } },
    });
    expect(tx.customer.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: 'yesid@example.com' } }),
    );
    expect(tx.transaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        reference: 'ORD-TEST',
        idempotencyKey: 'key-1',
        customerId: 'customer-1',
        variantId,
        productName: 'Café Sierra Nevada',
        variantLabel: '500 g · En grano',
        totalInCents: 10_800_000,
        delivery: {
          create: expect.objectContaining({
            recipientName: 'Yesid Hernandez',
            municipalityCode: '63001',
            city: 'Armenia',
            region: 'Quindío',
          }),
        },
      }),
      include: { delivery: true, fortune: true },
    });
    expect(result.isOk() && result.value).toMatchObject({
      id: transactionId,
      status: 'PENDING',
      deliveryStatus: 'PENDING',
    });
  });

  it('gives the purchase one active fortune picked at random', async () => {
    const { tx, repository } = fakeClient();
    tx.transaction.create.mockResolvedValueOnce(
      row({
        fortuneId: 'fortune-2',
        fortune: { message: 'Las mejores ideas aparecen entre sorbos.' },
      }),
    );
    jest.spyOn(Math, 'random').mockReturnValueOnce(0.6);

    const result = await repository.createPending(draft);

    expect(tx.fortune.findMany).toHaveBeenCalledWith({
      where: { active: true },
      select: { id: true },
      orderBy: { id: 'asc' },
    });
    expect(tx.transaction.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ fortuneId: 'fortune-2' }) }),
    );
    expect(result.isOk() && result.value.fortune).toBe('Las mejores ideas aparecen entre sorbos.');
  });

  it('stores the purchase without a fortune when none is active', async () => {
    const { tx, repository } = fakeClient({ fortunes: [] });

    const result = await repository.createPending(draft);

    expect(tx.transaction.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ fortuneId: null }) }),
    );
    expect(result.isOk() && result.value.fortune).toBeNull();
  });

  it('answers IDEMPOTENCY_CONFLICT when a concurrent request already used the key', async () => {
    const { tx, repository } = fakeClient();
    tx.transaction.create.mockRejectedValueOnce(
      Object.assign(new Error('Unique constraint failed'), {
        code: 'P2002',
        meta: { target: ['idempotency_key'] },
      }),
    );

    const result = await repository.createPending(draft);

    expect(result.isErr() && result.error.code).toBe('IDEMPOTENCY_CONFLICT');
  });

  it('answers INSUFFICIENT_STOCK without writing anything else when the reservation fails', async () => {
    const { tx, repository } = fakeClient({ reserved: 0 });

    const result = await repository.createPending(draft);

    expect(result.isErr() && result.error.code).toBe('INSUFFICIENT_STOCK');
    expect(tx.customer.upsert).not.toHaveBeenCalled();
    expect(tx.transaction.create).not.toHaveBeenCalled();
  });

  it('assigns the delivery and keeps the stock when the payment is approved', async () => {
    const { tx, repository } = fakeClient({
      stored: row({ status: 'APPROVED', delivery: { status: 'ASSIGNED' } }),
    });

    const result = await repository.finalize(transactionId, {
      status: 'APPROVED',
      statusMessage: null,
    });

    expect(tx.transaction.updateMany).toHaveBeenCalledWith({
      where: { id: transactionId, status: 'PENDING' },
      data: expect.objectContaining({ status: 'APPROVED', finalizedAt: expect.any(Date) }),
    });
    expect(tx.delivery.update).toHaveBeenCalledWith({
      where: { transactionId },
      data: { status: 'ASSIGNED' },
    });
    expect(tx.productVariant.update).not.toHaveBeenCalled();
    expect(result.isOk() && result.value.deliveryStatus).toBe('ASSIGNED');
  });

  it('cancels the delivery and returns the reserved units when the payment fails', async () => {
    const { tx, repository } = fakeClient();

    await repository.finalize(transactionId, { status: 'DECLINED', statusMessage: 'Declined' });

    expect(tx.delivery.update).toHaveBeenCalledWith({
      where: { transactionId },
      data: { status: 'CANCELLED' },
    });
    expect(tx.productVariant.update).toHaveBeenCalledWith({
      where: { id: variantId },
      data: { stock: { increment: 2 } },
    });
  });

  it('leaves an already finalized transaction untouched', async () => {
    const { tx, repository } = fakeClient({ settled: 0, stored: row({ status: 'APPROVED' }) });

    const result = await repository.finalize(transactionId, {
      status: 'DECLINED',
      statusMessage: null,
    });

    expect(tx.delivery.update).not.toHaveBeenCalled();
    expect(tx.productVariant.update).not.toHaveBeenCalled();
    expect(result.isOk() && result.value.status).toBe('APPROVED');
  });

  it('finds transactions by id and idempotency key and stores the gateway payment', async () => {
    const { tx, repository } = fakeClient();
    tx.transaction.findUnique.mockResolvedValueOnce(null);
    tx.transaction.findUniqueOrThrow.mockResolvedValueOnce(row({ gatewayTransactionId: 'gw-1' }));

    const missing = await repository.findById(transactionId);
    const byKey = await repository.findByIdempotencyKey('key-1');
    const attached = await repository.attachGatewayPayment(transactionId, {
      gatewayTransactionId: 'gw-1',
      cardBrand: 'VISA',
      cardLastFour: '4242',
    });

    expect(missing.isOk() && missing.value).toBeNull();
    expect(tx.transaction.updateMany).toHaveBeenCalledWith({
      where: { id: transactionId, status: 'PENDING', gatewayTransactionId: null },
      data: { gatewayTransactionId: 'gw-1', cardBrand: 'VISA', cardLastFour: '4242' },
    });
    expect(tx.transaction.findUnique).toHaveBeenLastCalledWith({
      where: { idempotencyKey: 'key-1' },
      include: { delivery: true, fortune: true },
    });
    expect(byKey.isOk() && byKey.value?.reference).toBe('ORD-TEST');
    expect(attached.isOk() && attached.value.gatewayTransactionId).toBe('gw-1');
  });

  it('turns database failures into a persistence error', async () => {
    const { tx, repository } = fakeClient();
    tx.productVariant.updateMany.mockRejectedValueOnce(new Error('deadlock detected'));
    tx.transaction.findUnique.mockRejectedValueOnce('timeout');

    const created = await repository.createPending(draft);
    const found = await repository.findById(transactionId);

    expect(created.isErr() && created.error.code).toBe('PERSISTENCE_ERROR');
    expect(found.isErr() && found.error.code).toBe('PERSISTENCE_ERROR');
  });

  it('defaults the delivery status and keeps other unique violations as persistence errors', async () => {
    const { tx, repository } = fakeClient();
    tx.transaction.findUnique.mockResolvedValueOnce(row({ delivery: null }));
    tx.transaction.create.mockRejectedValueOnce(
      Object.assign(new Error('Unique constraint failed'), {
        code: 'P2002',
        meta: { target: ['reference'] },
      }),
    );

    const found = await repository.findById(transactionId);
    const created = await repository.createPending(draft);

    expect(found.isOk() && found.value?.deliveryStatus).toBe('PENDING');
    expect(created.isErr() && created.error.code).toBe('PERSISTENCE_ERROR');
  });

  it('finds transactions by reference and lists the oldest stale PENDING ones first', async () => {
    const { tx, repository } = fakeClient();
    const createdBefore = new Date('2026-12-16T12:01:00Z');

    const byReference = await repository.findByReference('ORD-TEST');
    const stale = await repository.findStalePending(createdBefore, 50);

    expect(tx.transaction.findUnique).toHaveBeenLastCalledWith({
      where: { reference: 'ORD-TEST' },
      include: { delivery: true, fortune: true },
    });
    expect(tx.transaction.findMany).toHaveBeenCalledWith({
      where: { status: 'PENDING', createdAt: { lt: createdBefore } },
      orderBy: { createdAt: 'asc' },
      take: 50,
      include: { delivery: true, fortune: true },
    });
    expect(byReference.isOk() && byReference.value?.id).toBe(transactionId);
    expect(stale.isOk() && stale.value.map((item) => item.id)).toEqual([transactionId]);
  });
});
