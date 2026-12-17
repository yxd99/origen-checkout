import { env } from './config/env';
import { startMonitoring } from './shared/infrastructure/monitoring/monitoring';

startMonitoring({
  dsn: env.SENTRY_DSN,
  environment: env.NODE_ENV,
  release: env.SENTRY_RELEASE,
});
