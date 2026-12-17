import { ConsoleLogger } from '@nestjs/common';
import { logger } from '@sentry/nestjs';

export class MonitoredLogger extends ConsoleLogger {
  override log(message: unknown, ...context: unknown[]): void {
    super.log(message, ...context);
    logger.info(String(message), { context: context.at(-1) });
  }

  override warn(message: unknown, ...context: unknown[]): void {
    super.warn(message, ...context);
    logger.warn(String(message), { context: context.at(-1) });
  }

  override error(message: unknown, ...context: unknown[]): void {
    super.error(message, ...context);
    logger.error(String(message), { context: context.at(-1) });
  }
}
