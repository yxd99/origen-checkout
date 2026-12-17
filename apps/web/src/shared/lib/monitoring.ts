import type { BrowserOptions, ExhaustiveDataCollection } from '@sentry/react';
import {
  captureException,
  init,
  reactErrorHandler,
  reactRouterBrowserTracingIntegration,
  wrapCreateBrowserRouter,
} from '@sentry/react';
import { useEffect } from 'react';
import type { RootOptions } from 'react-dom/client';
import {
  createBrowserRouter,
  createRoutesFromChildren,
  matchRoutes,
  useLocation,
  useNavigationType,
} from 'react-router';

const PRODUCTION_SAMPLE_RATE = 0.1;

export const createMonitoredRouter = wrapCreateBrowserRouter(createBrowserRouter);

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

interface MonitoringOptions extends Pick<
  BrowserOptions,
  'dsn' | 'environment' | 'release' | 'transport'
> {
  apiUrl: string;
}

export function startMonitoring({ apiUrl, ...options }: MonitoringOptions): RootOptions {
  if (!options.dsn) return {};
  init({
    ...options,
    dataCollection: PRIVATE,
    integrations: [
      reactRouterBrowserTracingIntegration({
        useEffect,
        useLocation,
        useNavigationType,
        createRoutesFromChildren,
        matchRoutes,
      }),
    ],
    tracesSampleRate: options.environment === 'production' ? PRODUCTION_SAMPLE_RATE : 1,
    tracePropagationTargets: [apiUrl],
  });
  const onError = reactErrorHandler();
  return { onUncaughtError: onError, onCaughtError: onError, onRecoverableError: onError };
}

export function reportError(message: string): void {
  captureException(new Error(message));
}
