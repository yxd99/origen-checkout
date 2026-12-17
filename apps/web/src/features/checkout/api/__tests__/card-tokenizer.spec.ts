import { afterEach, describe, expect, it, jest } from '@jest/globals';

import { tokenizeCard } from '../card-tokenizer';

const card = {
  number: '4242424242424242',
  cvc: '123',
  expMonth: '08',
  expYear: '30',
  holderName: 'Yesid Hernandez',
};
const gateway = { gatewayBaseUrl: 'https://gateway.test/v1', publicKey: 'pub_test_key' };

const reply = (status: number, body: unknown) =>
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }));

afterEach(() => {
  jest.restoreAllMocks();
});

describe('tokenizeCard', () => {
  it('sends the card to the gateway with the public key and returns the token', async () => {
    const fetchMock = reply(201, { status: 'CREATED', data: { id: 'tok_test_123' } });

    await expect(tokenizeCard(gateway, card)).resolves.toEqual({ ok: true, token: 'tok_test_123' });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://gateway.test/v1/tokens/cards');
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer pub_test_key');
    expect(JSON.parse(init?.body as string)).toEqual({
      number: '4242424242424242',
      cvc: '123',
      exp_month: '08',
      exp_year: '30',
      card_holder: 'Yesid Hernandez',
    });
  });

  it('reports a card the gateway refuses', async () => {
    reply(422, { error: { type: 'INPUT_VALIDATION_ERROR' } });

    await expect(tokenizeCard(gateway, card)).resolves.toEqual({ ok: false, reason: 'rejected' });
  });

  it('reports a malformed answer as unavailable', async () => {
    reply(201, { data: {} });

    await expect(tokenizeCard(gateway, card)).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('reports a gateway outage or a network failure as unavailable', async () => {
    reply(503, {});
    await expect(tokenizeCard(gateway, card)).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });

    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(tokenizeCard(gateway, card)).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });
});
