import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, jest } from '@jest/globals';

import type {
  ReconcilePendingTransactionsUseCase,
  ReconciliationSummary,
} from '../../../application/reconcile-pending-transactions.use-case.js';
import type { PersistenceError } from '../../../../shared/domain/domain-error.js';
import type { Result } from '../../../../shared/domain/result.js';
import { AsyncResult, err, ok } from '../../../../shared/domain/result.js';
import { ReconciliationScheduler } from '../reconciliation.scheduler.js';

function useCaseReturning(...results: Result<ReconciliationSummary, PersistenceError>[]) {
  const execute = jest.fn(() =>
    AsyncResult.from(results.shift() ?? ok({ checked: 0, settled: 0 })),
  );
  return { execute, useCase: { execute } as unknown as ReconcilePendingTransactionsUseCase };
}

describe('ReconciliationScheduler', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('logs how many pending transactions were settled and stays quiet when there were none', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const { useCase } = useCaseReturning(
      ok({ checked: 3, settled: 2 }),
      ok({ checked: 0, settled: 0 }),
    );
    const scheduler = new ReconciliationScheduler(useCase, 0);

    await scheduler.run();
    await scheduler.run();

    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith('Settled 2 of 3 pending transactions');
  });

  it('logs failures without throwing', async () => {
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { useCase } = useCaseReturning(
      err({ code: 'PERSISTENCE_ERROR', message: 'The data store is not available' }),
    );

    await new ReconciliationScheduler(useCase, 0).run();

    expect(error).toHaveBeenCalledWith('Reconciliation failed: The data store is not available');
  });

  it('never runs two reconciliations at the same time', async () => {
    const { execute, useCase } = useCaseReturning();
    const scheduler = new ReconciliationScheduler(useCase, 0);

    await Promise.all([scheduler.run(), scheduler.run()]);

    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('runs on the configured interval until the module is destroyed, and is off with 0', async () => {
    jest.useFakeTimers();
    const { execute, useCase } = useCaseReturning();
    const scheduler = new ReconciliationScheduler(useCase, 1_000);
    const disabled = new ReconciliationScheduler(useCase, 0);

    scheduler.onApplicationBootstrap();
    disabled.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(2_000);
    scheduler.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(2_000);

    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('survives unexpected exceptions so the process keeps running', async () => {
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const execute = jest.fn(() => {
      throw new Error('mapper exploded');
    });
    const scheduler = new ReconciliationScheduler(
      { execute } as unknown as ReconcilePendingTransactionsUseCase,
      0,
    );

    await expect(scheduler.run()).resolves.toBeUndefined();
    await expect(scheduler.run()).resolves.toBeUndefined();

    expect(error).toHaveBeenCalledWith('Reconciliation crashed: mapper exploded');
    expect(execute).toHaveBeenCalledTimes(2);
  });
});
