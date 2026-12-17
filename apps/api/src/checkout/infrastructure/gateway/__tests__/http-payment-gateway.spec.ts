import { createHash } from 'node:crypto';

import { describe, expect, it, jest } from '@jest/globals';

import type { CardPaymentRequest } from '../../../domain/payment-gateway';
import type { GatewayConfig } from '../http-payment-gateway';
import { HttpPaymentGateway } from '../http-payment-gateway';

const config: GatewayConfig = {
  baseUrl: 'https://sandbox.gateway.test/v1',
  publicKey: 'pub_test_key',
  privateKey: 'prv_test_key',
  integritySecret: 'test_integrity_secret',
  timeoutMs: 1_000,
};

const paymentRequest: CardPaymentRequest = {
  reference: 'ref-123',
  amountInCents: 6_000_000,
  currency: 'COP',
  customerEmail: 'yesid@example.com',
  cardToken: 'tok_test_123',
  installments: 1,
  acceptanceToken: 'acceptance',
  personalDataAuthToken: 'personal',
  customer: { fullName: 'Yesid Hernandez', phoneNumber: '3001234567' },
  shipping: {
    recipientName: 'Yesid Hernandez',
    addressLine1: 'Calle 10 # 20-30',
    municipalityCode: '63001',
    city: 'Armenia',
    region: 'Quindío',
    phoneNumber: '3001234567',
  },
};

const gatewayTransaction = {
  id: '15113-1797475429-55811',
  status: 'APPROVED',
  status_message: null,
  payment_method: { extra: { brand: 'VISA', last_four: '4242' } },
};

type FetchMock = jest.Mock<(url: string, init?: RequestInit) => Promise<Response>>;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function gatewayWith(...responses: (Response | Error)[]) {
  const fetchMock: FetchMock = jest.fn(async () => {
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return next ?? jsonResponse(500, {});
  });
  return { gateway: new HttpPaymentGateway(config, fetchMock), fetchMock };
}

describe('HttpPaymentGateway', () => {
  it('reads both acceptance tokens from the merchant', async () => {
    const { gateway, fetchMock } = gatewayWith(
      jsonResponse(200, {
        data: {
          presigned_acceptance: { acceptance_token: 'acc', permalink: 'https://terms.test' },
          presigned_personal_data_auth: { acceptance_token: 'pda', permalink: 'https://data.test' },
        },
      }),
    );

    const result = await gateway.getAcceptanceTokens();

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://sandbox.gateway.test/v1/merchants/pub_test_key',
    );
    expect(result.unwrapOr(null as never)).toEqual({
      acceptanceToken: 'acc',
      acceptancePermalink: 'https://terms.test',
      personalDataAuthToken: 'pda',
      personalDataAuthPermalink: 'https://data.test',
    });
  });

  it('creates a card payment signed with the integrity secret', async () => {
    const { gateway, fetchMock } = gatewayWith(
      jsonResponse(201, { data: { ...gatewayTransaction, status: 'PENDING' } }),
    );

    const result = await gateway.createCardPayment(paymentRequest);

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    const body = JSON.parse(String(init?.body));
    const expectedSignature = createHash('sha256')
      .update('ref-1236000000COPtest_integrity_secret')
      .digest('hex');
    expect(url).toBe('https://sandbox.gateway.test/v1/transactions');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer prv_test_key' });
    expect(body).toMatchObject({
      amount_in_cents: 6_000_000,
      currency: 'COP',
      reference: 'ref-123',
      signature: expectedSignature,
      acceptance_token: 'acceptance',
      accept_personal_auth: 'personal',
      payment_method: { type: 'CARD', token: 'tok_test_123', installments: 1 },
      customer_data: { full_name: 'Yesid Hernandez', phone_number: '+573001234567' },
      shipping_address: { country: 'CO', city: 'Armenia', phone_number: '573001234567' },
    });
    expect(result.isOk() && result.value).toEqual({
      id: gatewayTransaction.id,
      reference: null,
      amountInCents: null,
      currency: null,
      status: 'PENDING',
      statusMessage: null,
      cardBrand: 'VISA',
      cardLastFour: '4242',
    });
  });

  it('reads the payment status by id', async () => {
    const { gateway, fetchMock } = gatewayWith(jsonResponse(200, { data: gatewayTransaction }));

    const result = await gateway.getPayment(gatewayTransaction.id);

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `https://sandbox.gateway.test/v1/transactions/${gatewayTransaction.id}`,
    );
    expect(result.isOk() && result.value.status).toBe('APPROVED');
  });

  it('maps client errors to PAYMENT_REJECTED', async () => {
    const { gateway } = gatewayWith(
      jsonResponse(422, {
        error: { type: 'INPUT_VALIDATION_ERROR', messages: { token: ['invalid'] } },
      }),
    );

    const result = await gateway.createCardPayment(paymentRequest);

    expect(result.isErr() && result.error.code).toBe('PAYMENT_REJECTED');
  });

  it('maps server errors, timeouts and network failures to PAYMENT_GATEWAY_UNAVAILABLE', async () => {
    const { gateway } = gatewayWith(
      jsonResponse(503, {}),
      new Error('socket hang up'),
      jsonResponse(200, { unexpected: true }),
    );

    const serverError = await gateway.getPayment('a');
    const networkError = await gateway.getPayment('b');
    const malformed = await gateway.getPayment('c');

    for (const result of [serverError, networkError, malformed]) {
      expect(result.isErr() && result.error.code).toBe('PAYMENT_GATEWAY_UNAVAILABLE');
    }
  });
});

describe('HttpPaymentGateway lookups and unknown statuses', () => {
  it('finds a payment by reference and answers null when there is none', async () => {
    const { gateway, fetchMock } = gatewayWith(
      jsonResponse(200, { data: [gatewayTransaction] }),
      jsonResponse(200, { data: [] }),
    );

    const found = await gateway.findPaymentByReference('ORD-1 2');
    const missing = await gateway.findPaymentByReference('ORD-2');

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://sandbox.gateway.test/v1/transactions?reference=ORD-1%202',
    );
    expect(found.isOk() && found.value?.status).toBe('APPROVED');
    expect(missing.isOk() && missing.value).toBeNull();
  });

  it('keeps unknown statuses as PENDING so the order is not cancelled', async () => {
    const { gateway } = gatewayWith(jsonResponse(200, { data: { id: 'x', status: 'WEIRD' } }));

    const result = await gateway.getPayment('x');

    expect(result.isOk() && result.value.status).toBe('PENDING');
  });

  it('treats a malformed reference lookup as PAYMENT_GATEWAY_UNAVAILABLE', async () => {
    const { gateway } = gatewayWith(jsonResponse(200, { data: { id: 'not-a-list' } }));

    const result = await gateway.findPaymentByReference('ORD-1');

    expect(result.isErr() && result.error.code).toBe('PAYMENT_GATEWAY_UNAVAILABLE');
  });
});
