import { afterAll, afterEach, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { close, flush } from '@sentry/react';

import { env } from '../../../config/env';
import { tokenizeCard } from '../../../features/checkout/api/card-tokenizer';
import { makeStore } from '../../../app/store';
import { productsApi } from '../../../features/catalog/api/products.api';
import { startMonitoring } from '../monitoring';

const API_URL = env.API_URL;

describe('startMonitoring', () => {
  const send = jest.fn((_envelope: unknown) => Promise.resolve({}));
  const fetchMock = jest.fn<typeof fetch>();
  const originalFetch = globalThis.fetch;

  const start = () =>
    startMonitoring({
      dsn: 'https://public@errors.example.com/2',
      environment: 'test',
      release: 'abc1234',
      apiUrl: API_URL,
      transport: () => ({ send, flush: () => Promise.resolve(true) }),
    });

  const sent = async (): Promise<string> => {
    await flush();
    return JSON.stringify(send.mock.calls);
  };

  beforeAll(() => {
    performance.getEntriesByType ??= () => [];
    globalThis.fetch = fetchMock;
  });

  afterEach(async () => {
    await close();
    jest.clearAllMocks();
  });

  afterAll(() => {
    globalThis.fetch = originalFetch;
  });

  it('does nothing without a DSN', () => {
    expect(startMonitoring({ dsn: undefined, apiUrl: API_URL })).toEqual({});
  });

  it('reports rendering errors with the release', async () => {
    const { onUncaughtError } = start();

    onUncaughtError?.(new Error('Cannot render'), { componentStack: '' });

    const envelopes = await sent();
    expect(envelopes).toContain('Cannot render');
    expect(envelopes).toContain('"release":"abc1234"');
  });

  it('reports an unreachable API and lets the API continue the trace', async () => {
    start();
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await makeStore().dispatch(productsApi.endpoints.getProducts.initiate());

    expect(await sent()).toContain('API unreachable: getProducts');
    const [request, init] = fetchMock.mock.calls[0]!;
    const headers = new Headers(init?.headers ?? (request as Request).headers);
    expect(headers.get('sentry-trace')).toMatch(/^[0-9a-f]{32}-/);
  });

  it('never sends card data or trace headers when the gateway fails', async () => {
    start();
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await tokenizeCard(
      { gatewayBaseUrl: 'https://gateway.test/v1', publicKey: 'pub_test_secret' },
      {
        number: '4242424242424242',
        cvc: '987',
        expMonth: '12',
        expYear: '34',
        holderName: 'Ana Compradora',
      },
    );

    const envelopes = await sent();
    expect(envelopes).toContain('Card tokenization unavailable');
    for (const secret of ['4242424242424242', '987"', 'Ana Compradora', 'pub_test_secret']) {
      expect(envelopes).not.toContain(secret);
    }
    const headers = new Headers(fetchMock.mock.calls[0]![1]?.headers);
    expect(headers.has('sentry-trace')).toBe(false);
  });
});
