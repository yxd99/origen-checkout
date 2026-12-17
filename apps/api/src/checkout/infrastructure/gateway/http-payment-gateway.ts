import { createHash } from 'node:crypto';

import { Logger } from '@nestjs/common';
import type { TransactionStatus } from '@repo/shared';
import { TRANSACTION_STATUSES } from '@repo/shared';

import { AsyncResult, err, ok } from '../../../shared/domain/result.js';
import type {
  AcceptanceTokens,
  CardPaymentRequest,
  GatewayPayment,
  PaymentGateway,
  PaymentGatewayError,
} from '../../domain/payment-gateway.js';

export interface GatewayConfig {
  baseUrl: string;
  publicKey: string;
  privateKey: string;
  integritySecret: string;
  timeoutMs: number;
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

interface MerchantResponse {
  data: {
    presigned_acceptance: { acceptance_token: string; permalink: string };
    presigned_personal_data_auth: { acceptance_token: string; permalink: string };
  };
}

interface TransactionResponse {
  data: {
    id: string;
    status: string;
    status_message?: string | null;
    payment_method?: { extra?: { brand?: string; last_four?: string } };
  };
}

interface TransactionListResponse {
  data: TransactionResponse['data'][];
}

const COUNTRY_CODE = 'CO';
const PHONE_PREFIX = '57';

const unavailable = (): PaymentGatewayError => ({
  code: 'PAYMENT_GATEWAY_UNAVAILABLE',
  message: 'The payment gateway is not available, try again later',
});

const rejected = (): PaymentGatewayError => ({
  code: 'PAYMENT_REJECTED',
  message: 'The payment gateway rejected the payment data',
});

export function integritySignature(
  reference: string,
  amountInCents: number,
  currency: string,
  secret: string,
): string {
  return createHash('sha256')
    .update(`${reference}${amountInCents}${currency}${secret}`)
    .digest('hex');
}

export class HttpPaymentGateway implements PaymentGateway {
  private readonly logger = new Logger(HttpPaymentGateway.name);

  constructor(
    private readonly config: GatewayConfig,
    private readonly httpFetch: Fetch = fetch,
  ) {}

  getAcceptanceTokens(): AsyncResult<AcceptanceTokens, PaymentGatewayError> {
    return this.request<MerchantResponse>(`/merchants/${this.config.publicKey}`).andThen(
      ({ data }) =>
        data?.presigned_acceptance && data.presigned_personal_data_auth
          ? ok({
              acceptanceToken: data.presigned_acceptance.acceptance_token,
              acceptancePermalink: data.presigned_acceptance.permalink,
              personalDataAuthToken: data.presigned_personal_data_auth.acceptance_token,
              personalDataAuthPermalink: data.presigned_personal_data_auth.permalink,
            })
          : err(unavailable()),
    );
  }

  createCardPayment(request: CardPaymentRequest): AsyncResult<GatewayPayment, PaymentGatewayError> {
    const { shipping } = request;
    const body = {
      amount_in_cents: request.amountInCents,
      currency: request.currency,
      reference: request.reference,
      customer_email: request.customerEmail,
      signature: integritySignature(
        request.reference,
        request.amountInCents,
        request.currency,
        this.config.integritySecret,
      ),
      acceptance_token: request.acceptanceToken,
      accept_personal_auth: request.personalDataAuthToken,
      payment_method: {
        type: 'CARD',
        token: request.cardToken,
        installments: request.installments,
      },
      customer_data: {
        full_name: request.customer.fullName,
        phone_number: `+${PHONE_PREFIX}${request.customer.phoneNumber}`,
      },
      shipping_address: {
        name: shipping.recipientName,
        address_line_1: shipping.addressLine1,
        address_line_2: shipping.addressLine2,
        city: shipping.city,
        region: shipping.region,
        postal_code: shipping.postalCode,
        country: COUNTRY_CODE,
        phone_number: `${PHONE_PREFIX}${shipping.phoneNumber}`,
      },
    };

    return this.request<TransactionResponse>('/transactions', {
      method: 'POST',
      body: JSON.stringify(body),
    }).andThen(toGatewayPayment);
  }

  getPayment(id: string): AsyncResult<GatewayPayment, PaymentGatewayError> {
    return this.request<TransactionResponse>(`/transactions/${encodeURIComponent(id)}`).andThen(
      toGatewayPayment,
    );
  }

  findPaymentByReference(
    reference: string,
  ): AsyncResult<GatewayPayment | null, PaymentGatewayError> {
    return this.request<TransactionListResponse>(
      `/transactions?reference=${encodeURIComponent(reference)}`,
    ).andThen(({ data }) => {
      if (!Array.isArray(data))
        return err<GatewayPayment | null, PaymentGatewayError>(unavailable());
      const [first] = data;
      return first
        ? toGatewayPayment({ data: first })
        : ok<GatewayPayment | null, PaymentGatewayError>(null);
    });
  }

  private request<T>(path: string, init: RequestInit = {}): AsyncResult<T, PaymentGatewayError> {
    const call = async (): Promise<T> => {
      const response = await this.httpFetch(`${this.config.baseUrl}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${this.config.privateKey}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new GatewayHttpError(response.status, payload);
      return payload as T;
    };

    return AsyncResult.fromPromise(call(), (cause) => {
      if (cause instanceof GatewayHttpError && cause.status < 500) {
        this.logger.warn(
          `Gateway rejected ${path.split('?')[0]} with ${cause.status} ${errorType(cause.payload)}`,
        );
        return rejected();
      }
      this.logger.error(`Gateway call ${path} failed: ${String(cause)}`);
      return unavailable();
    });
  }
}

class GatewayHttpError extends Error {
  constructor(
    readonly status: number,
    readonly payload: unknown,
  ) {
    super(`Gateway answered ${status}`);
  }
}

function errorType(payload: unknown): string {
  const type = (payload as { error?: { type?: unknown } } | null)?.error?.type;
  return typeof type === 'string' ? type : 'UNKNOWN_ERROR';
}

function toGatewayPayment({ data }: TransactionResponse) {
  if (!data?.id) return err<GatewayPayment, PaymentGatewayError>(unavailable());
  const status = (TRANSACTION_STATUSES as readonly string[]).includes(data.status)
    ? (data.status as TransactionStatus)
    : 'PENDING';
  return ok<GatewayPayment, PaymentGatewayError>({
    id: data.id,
    status,
    statusMessage: data.status_message ?? null,
    cardBrand: data.payment_method?.extra?.brand ?? null,
    cardLastFour: data.payment_method?.extra?.last_four ?? null,
  });
}
