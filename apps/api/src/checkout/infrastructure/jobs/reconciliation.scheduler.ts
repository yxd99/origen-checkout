import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { withIsolationScope } from '@sentry/nestjs';

import { reportError } from '../../../shared/infrastructure/monitoring/monitoring';
import type { ReconcilePendingTransactionsUseCase } from '../../application/reconcile-pending-transactions.use-case';

export class ReconciliationScheduler implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ReconciliationScheduler.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly reconcile: ReconcilePendingTransactionsUseCase,
    private readonly intervalMs: number,
  ) {}

  onApplicationBootstrap(): void {
    if (this.intervalMs <= 0) return;
    this.timer = setInterval(() => void withIsolationScope(() => this.run()), this.intervalMs);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.reconcile.execute().match({
        ok: ({ checked, settled }) => {
          if (checked > 0) this.logger.log(`Settled ${settled} of ${checked} pending transactions`);
        },
        err: (error) => this.logger.error(`Reconciliation failed: ${error.message}`),
      });
    } catch (cause) {
      this.logger.error(
        `Reconciliation crashed: ${cause instanceof Error ? cause.message : String(cause)}`,
      );
      reportError(cause);
    } finally {
      this.running = false;
    }
  }
}
