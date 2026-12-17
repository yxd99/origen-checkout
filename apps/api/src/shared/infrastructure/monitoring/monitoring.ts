import type { ExhaustiveDataCollection, NodeOptions } from '@sentry/nestjs';
import { captureException, init } from '@sentry/nestjs';

const PRIVATE: ExhaustiveDataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 5,
};

const HEALTH_CHECK = /^GET \/api\/health/;
const PRODUCTION_SAMPLE_RATE = 0.1;

export const TRACE_HEADERS = ['sentry-trace', 'baggage'];

type MonitoringOptions = Pick<NodeOptions, 'dsn' | 'environment' | 'release' | 'transport'>;

export function startMonitoring(options: MonitoringOptions): void {
  if (!options.dsn) return;
  const sampleRate = options.environment === 'production' ? PRODUCTION_SAMPLE_RATE : 1;
  init({
    ...options,
    dataCollection: PRIVATE,
    tracesSampler: ({ name, inheritOrSampleWith }) =>
      HEALTH_CHECK.test(name) ? 0 : inheritOrSampleWith(sampleRate),
    tracePropagationTargets: [],
    beforeSendLog: (log) => (HEALTH_CHECK.test(String(log.message)) ? null : log),
  });
}

export function reportError(cause: unknown): void {
  captureException(cause);
}
