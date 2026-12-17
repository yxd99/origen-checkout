import { Injectable, Logger } from '@nestjs/common';
import { TransactionStatus } from '@repo/shared';

import type {
  Delivery as DeliveryRow,
  Fortune as FortuneRow,
  Transaction as TransactionRow,
} from '../../../generated/prisma/client';
import type { PersistenceError } from '../../../shared/domain/domain-error';
import { persistenceError } from '../../../shared/domain/domain-error';
import { reportError } from '../../../shared/infrastructure/monitoring/monitoring';
import { AsyncResult, err, ok } from '../../../shared/domain/result';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
import type {
  IdempotencyConflictError,
  InsufficientStockError,
} from '../../domain/checkout.errors';
import { idempotencyConflict, insufficientStock } from '../../domain/checkout.errors';
import type { Transaction } from '../../domain/transaction';
import { DeliveryStatus } from '../../domain/transaction';
import type {
  GatewayAttachment,
  PendingTransactionDraft,
  TransactionOutcome,
  TransactionRepository,
} from '../../domain/transaction.repository';

const isIdempotencyKeyViolation = (cause: unknown): boolean =>
  typeof cause === 'object' &&
  cause !== null &&
  (cause as { code?: unknown }).code === 'P2002' &&
  JSON.stringify((cause as { meta?: unknown }).meta ?? {}).includes('idempotency');

type TransactionWithDelivery = TransactionRow & {
  delivery: DeliveryRow | null;
  fortune: Pick<FortuneRow, 'message'> | null;
};

const withDelivery = { delivery: true, fortune: true } as const;

export const toTransaction = (row: TransactionWithDelivery): Transaction => ({
  id: row.id,
  reference: row.reference,
  productId: row.productId,
  variantId: row.variantId,
  productName: row.productName,
  variantLabel: row.variantLabel,
  quantity: row.quantity,
  unitPriceInCents: row.unitPriceInCents,
  productAmountInCents: row.productAmountInCents,
  baseFeeInCents: row.baseFeeInCents,
  deliveryFeeInCents: row.deliveryFeeInCents,
  totalInCents: row.totalInCents,
  currency: row.currency,
  status: row.status,
  statusMessage: row.statusMessage,
  gatewayTransactionId: row.gatewayTransactionId,
  cardBrand: row.cardBrand,
  cardLastFour: row.cardLastFour,
  deliveryStatus: row.delivery?.status ?? DeliveryStatus.Pending,
  fortune: row.fortune?.message ?? null,
  createdAt: row.createdAt,
  finalizedAt: row.finalizedAt,
});

@Injectable()
export class PrismaTransactionRepository implements TransactionRepository {
  private readonly logger = new Logger(PrismaTransactionRepository.name);

  constructor(private readonly prisma: PrismaService) {}

  createPending(
    draft: PendingTransactionDraft,
  ): AsyncResult<
    Transaction,
    InsufficientStockError | IdempotencyConflictError | PersistenceError
  > {
    const { customer, delivery, ...transaction } = draft;

    return AsyncResult.fromPromise(
      this.prisma.$transaction(async (tx) => {
        const reserved = await tx.productVariant.updateMany({
          where: { id: draft.variantId, stock: { gte: draft.quantity } },
          data: { stock: { decrement: draft.quantity } },
        });
        if (reserved.count === 0) return null;

        const { id: customerId } = await tx.customer.upsert({
          where: { email: customer.email },
          create: customer,
          update: { fullName: customer.fullName, phoneNumber: customer.phoneNumber },
        });

        const fortunes = await tx.fortune.findMany({
          where: { active: true },
          select: { id: true },
          orderBy: { id: 'asc' },
        });
        const fortuneId = fortunes[Math.floor(Math.random() * fortunes.length)]?.id ?? null;

        return tx.transaction.create({
          data: {
            ...transaction,
            customerId,
            fortuneId,
            delivery: { create: { recipientName: customer.fullName, ...delivery } },
          },
          include: withDelivery,
        });
      }),
      (cause): IdempotencyConflictError | PersistenceError =>
        isIdempotencyKeyViolation(cause) ? idempotencyConflict() : this.onError(cause),
    ).andThen((row) =>
      row
        ? ok<Transaction, InsufficientStockError>(toTransaction(row))
        : err<Transaction, InsufficientStockError>(insufficientStock(draft.variantId)),
    );
  }

  findById(id: string): AsyncResult<Transaction | null, PersistenceError> {
    return AsyncResult.fromPromise(
      this.prisma.transaction.findUnique({ where: { id }, include: withDelivery }),
      this.onError,
    ).map((row) => (row ? toTransaction(row) : null));
  }

  findByReference(reference: string): AsyncResult<Transaction | null, PersistenceError> {
    return AsyncResult.fromPromise(
      this.prisma.transaction.findUnique({ where: { reference }, include: withDelivery }),
      this.onError,
    ).map((row) => (row ? toTransaction(row) : null));
  }

  findStalePending(
    createdBefore: Date,
    limit: number,
  ): AsyncResult<Transaction[], PersistenceError> {
    return AsyncResult.fromPromise(
      this.prisma.transaction.findMany({
        where: { status: TransactionStatus.Pending, createdAt: { lt: createdBefore } },
        orderBy: { createdAt: 'asc' },
        take: limit,
        include: withDelivery,
      }),
      this.onError,
    ).map((rows) => rows.map(toTransaction));
  }

  findByIdempotencyKey(key: string): AsyncResult<Transaction | null, PersistenceError> {
    return AsyncResult.fromPromise(
      this.prisma.transaction.findUnique({ where: { idempotencyKey: key }, include: withDelivery }),
      this.onError,
    ).map((row) => (row ? toTransaction(row) : null));
  }

  attachGatewayPayment(
    id: string,
    attachment: GatewayAttachment,
  ): AsyncResult<Transaction, PersistenceError> {
    return AsyncResult.fromPromise(
      this.prisma.transaction
        .updateMany({
          where: { id, status: TransactionStatus.Pending, gatewayTransactionId: null },
          data: attachment,
        })
        .then(() =>
          this.prisma.transaction.findUniqueOrThrow({ where: { id }, include: withDelivery }),
        ),
      this.onError,
    ).map(toTransaction);
  }

  finalize(id: string, outcome: TransactionOutcome): AsyncResult<Transaction, PersistenceError> {
    const approved = outcome.status === TransactionStatus.Approved;

    return AsyncResult.fromPromise(
      this.prisma.$transaction(async (tx) => {
        const settled = await tx.transaction.updateMany({
          where: { id, status: TransactionStatus.Pending },
          data: { ...outcome, finalizedAt: new Date() },
        });

        if (settled.count === 1) {
          const { variantId, quantity } = await tx.transaction.findUniqueOrThrow({ where: { id } });
          await tx.delivery.update({
            where: { transactionId: id },
            data: { status: approved ? DeliveryStatus.Assigned : DeliveryStatus.Cancelled },
          });
          if (!approved) {
            await tx.productVariant.update({
              where: { id: variantId },
              data: { stock: { increment: quantity } },
            });
          }
        }

        return tx.transaction.findUniqueOrThrow({ where: { id }, include: withDelivery });
      }),
      this.onError,
    ).map(toTransaction);
  }

  private readonly onError = (cause: unknown): PersistenceError => {
    this.logger.error(cause instanceof Error ? cause.message : String(cause));
    reportError(cause);
    return persistenceError();
  };
}
