import { TransactionStatus } from '@repo/shared';

import type { PersistenceError } from '../../shared/domain/domain-error';
import type { AsyncResult } from '../../shared/domain/result';
import type { Transaction } from '../domain/transaction';
import type { TransactionRepository } from '../domain/transaction.repository';
import type { GetTransactionUseCase } from './get-transaction.use-case';

export const RECONCILE_AFTER_MS = 60 * 1000;
export const RECONCILE_BATCH_SIZE = 50;

export interface ReconciliationSummary {
  checked: number;
  settled: number;
}

export class ReconcilePendingTransactionsUseCase {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly getTransaction: GetTransactionUseCase,
    private readonly now: () => Date = () => new Date(),
  ) {}

  execute(): AsyncResult<ReconciliationSummary, PersistenceError> {
    const createdBefore = new Date(this.now().getTime() - RECONCILE_AFTER_MS);

    return this.transactions
      .findStalePending(createdBefore, RECONCILE_BATCH_SIZE)
      .map(async (pending) => {
        let settled = 0;
        for (const transaction of pending) {
          if (await this.settledNow(transaction)) settled += 1;
        }
        return { checked: pending.length, settled };
      });
  }

  private async settledNow(transaction: Transaction): Promise<boolean> {
    const result = await this.getTransaction.execute(transaction.id);
    return result.isOk() && result.value.status !== TransactionStatus.Pending;
  }
}
