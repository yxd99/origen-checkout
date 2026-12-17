import type { CreateTransactionRequest } from '@repo/shared';
import { useRef } from 'react';
import { useNavigate } from 'react-router';

import { useAppDispatch, useAppStore } from '../../../app/hooks';
import { tokenizeCard } from '../api/card-tokenizer';
import { checkoutApi, useCreateTransactionMutation } from '../api/checkout.api';
import type { CheckoutItem } from '../model/checkout.slice';
import {
  paymentAttemptCleared,
  paymentAttemptStarted,
  transactionCreated,
} from '../model/checkout.slice';
import { checkoutErrorMessage } from '../model/checkout-errors';
import type { PaymentFormValues } from '../model/payment-form';
import { toCardDetails, toCheckoutRequest } from '../model/payment-form';

export const PaymentStep = { Card: 'card', Confirm: 'confirm' } as const;
export type PaymentStep = (typeof PaymentStep)[keyof typeof PaymentStep];

type StepListener = (step: PaymentStep) => void;

interface Attempt {
  fingerprint: string;
  idempotencyKey: string;
  body: CreateTransactionRequest;
}

const GATEWAY_DOWN = 'La pasarela de pagos no responde. Intente de nuevo en unos minutos.';
const CARD_REJECTED = 'No pudimos validar la tarjeta. Revise los datos e intente de nuevo.';

const mayHaveCreatedTransaction = (error: unknown): boolean => {
  const { status, data } = (error ?? {}) as { status?: unknown; data?: { code?: unknown } };
  return typeof status !== 'number' || status >= 500 || data?.code === 'IDEMPOTENCY_CONFLICT';
};

export function usePlaceOrder(item: CheckoutItem) {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const navigate = useNavigate();
  const [createTransaction] = useCreateTransactionMutation();
  const attempt = useRef<Attempt | null>(null);
  const inFlight = useRef<Promise<string | null> | null>(null);

  const attemptKey = (): string => {
    const remembered = store.getState().checkout.paymentAttemptKey;
    if (remembered) return remembered;
    const key = crypto.randomUUID();
    dispatch(paymentAttemptStarted(key));
    return key;
  };

  const prepare = async (
    values: PaymentFormValues,
    onStep: StepListener,
  ): Promise<Attempt | string> => {
    const card = toCardDetails(values);
    const fingerprint = JSON.stringify([card, item, values]);
    if (attempt.current?.fingerprint === fingerprint) return attempt.current;

    onStep(PaymentStep.Card);
    const idempotencyKey = attemptKey();
    const request = dispatch(
      checkoutApi.endpoints.getCheckoutConfig.initiate(undefined, { forceRefetch: true }),
    );
    try {
      const config = await request.unwrap();
      const tokenized = await tokenizeCard(config, card);
      if (!tokenized.ok) return tokenized.reason === 'rejected' ? CARD_REJECTED : GATEWAY_DOWN;
      return {
        fingerprint,
        idempotencyKey,
        body: toCheckoutRequest(values, {
          variantId: item.variantId,
          quantity: item.quantity,
          cardToken: tokenized.token,
          acceptanceToken: config.acceptanceToken,
          personalDataAuthToken: config.personalDataAuthToken,
        }),
      };
    } catch {
      return GATEWAY_DOWN;
    } finally {
      request.unsubscribe();
    }
  };

  const run = async (values: PaymentFormValues, onStep: StepListener): Promise<string | null> => {
    const prepared = await prepare(values, onStep);
    if (typeof prepared === 'string') return prepared;
    attempt.current = prepared;
    onStep(PaymentStep.Confirm);

    const result = await createTransaction({
      body: prepared.body,
      idempotencyKey: prepared.idempotencyKey,
    });
    if ('error' in result) {
      if (!mayHaveCreatedTransaction(result.error)) {
        attempt.current = null;
        dispatch(paymentAttemptCleared());
      }
      return checkoutErrorMessage(result.error);
    }

    attempt.current = null;
    dispatch(transactionCreated(result.data.id));
    void navigate(`/estado/${result.data.id}`, { replace: true });
    return null;
  };

  return (values: PaymentFormValues, onStep: StepListener = () => {}): Promise<string | null> => {
    inFlight.current ??= run(values, onStep).finally(() => {
      inFlight.current = null;
    });
    return inFlight.current;
  };
}
