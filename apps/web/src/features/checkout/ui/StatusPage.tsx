import { TransactionStatus } from '@repo/shared';
import type { ReactNode } from 'react';
import { useEffect, useId, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { useParams } from 'react-router';

import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { api } from '../../../shared/api/api';
import { formatCop } from '../../../shared/lib/money';
import { Alert } from '../../../shared/ui/Alert';
import { Button, ButtonLink } from '../../../shared/ui/Button';
import { Skeleton } from '../../../shared/ui/Skeleton';
import { selectAccessToken } from '../../purchases/model/purchases.slice';
import type { Transaction } from '../api/checkout.api';
import { useGetTransactionQuery } from '../api/checkout.api';
import { checkoutReset, paymentFailed } from '../model/checkout.slice';
import { cityName } from '../model/city';

export const STATUS_POLL_INTERVAL_MS = 3000;

type Tone = 'success' | 'danger' | 'warning';

const FAILURES: Record<string, { title: string; message: string; retry: string }> = {
  [TransactionStatus.Declined]: {
    title: 'Pago rechazado',
    message:
      'El banco no aprobó la transacción y no se hizo ningún cobro. Puede intentar con otra tarjeta.',
    retry: 'Intentar con otra tarjeta',
  },
  [TransactionStatus.Voided]: {
    title: 'Pago anulado',
    message: 'La transacción fue anulada y no se hizo ningún cobro.',
    retry: 'Intentar de nuevo',
  },
  [TransactionStatus.Error]: {
    title: 'No pudimos procesar el pago',
    message: 'Hubo un problema con la pasarela de pagos y no se hizo ningún cobro.',
    retry: 'Intentar de nuevo',
  },
};

const BRAND_NAMES: Record<string, string> = { VISA: 'VISA', MASTERCARD: 'Mastercard' };

export function StatusPage() {
  const { transactionId = '' } = useParams();
  const [pending, setPending] = useState(true);
  const accessToken = useAppSelector((state) => selectAccessToken(state, transactionId));
  const query = useGetTransactionQuery(
    accessToken ? { id: transactionId, accessToken } : skipToken,
    {
      pollingInterval: pending ? STATUS_POLL_INTERVAL_MS : 0,
      skipPollingIfUnfocused: false,
    },
  );
  const transaction = query.data;
  const status = transaction?.status;

  const stillPending = status === undefined || status === TransactionStatus.Pending;
  if (status && pending !== stillPending) setPending(stillPending);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6">
      {!accessToken ? (
        <LoadError notFound onRetry={() => void query.refetch()} />
      ) : transaction ? (
        <TransactionResult transaction={transaction} />
      ) : query.isError ? (
        <LoadError notFound={isNotFound(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <div aria-busy="true" className="flex flex-col items-center gap-4">
          <Skeleton className="size-18 rounded-full" />
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-40 w-full rounded-lg" />
        </div>
      )}
    </div>
  );
}

function TransactionResult({ transaction }: { transaction: Transaction }) {
  const dispatch = useAppDispatch();
  const checkout = useAppSelector((state) => state.checkout);
  const { status } = transaction;
  const ownsCheckout = checkout.transactionId === transaction.id;
  const canRetryHere = checkout.item?.variantId === transaction.variantId;
  const city = checkout.contact ? cityName(checkout.contact.municipalityCode) : '';
  const productPath = `/productos/${transaction.productId}`;

  useEffect(() => {
    if (status === TransactionStatus.Pending) return;
    dispatch(api.util.invalidateTags(['Product']));
    if (!ownsCheckout) return;
    dispatch(status === TransactionStatus.Approved ? checkoutReset() : paymentFailed());
  }, [dispatch, status, ownsCheckout]);

  const failure = FAILURES[status];

  return (
    <>
      {status === TransactionStatus.Approved ? (
        <>
          <Outcome tone="success" title="¡Gracias por su compra!" icon={<CheckIcon />}>
            {city
              ? `El pago fue aprobado y su pedido ya tiene entrega asignada a ${city}.`
              : 'El pago fue aprobado y su pedido ya tiene entrega asignada.'}
          </Outcome>
          {transaction.fortune && <FortuneCookie fortune={transaction.fortune} />}
        </>
      ) : failure ? (
        <Outcome tone="danger" title={failure.title} icon={<CrossIcon />}>
          {failure.message}
        </Outcome>
      ) : (
        <Outcome tone="warning" title="Confirmando su pago" icon={<Spinner />}>
          La pasarela aún no responde. Esta pantalla se actualiza sola y puede recargarla sin perder
          el pedido.
        </Outcome>
      )}

      <PurchaseDetails transaction={transaction} />

      <div className="flex flex-col gap-2">
        {failure && (
          <ButtonLink to={canRetryHere || ownsCheckout ? '/pago' : productPath}>
            {failure.retry}
          </ButtonLink>
        )}
        <ButtonLink to={productPath} variant={failure ? 'secondary' : 'primary'}>
          Volver al producto
        </ButtonLink>
        <ButtonLink to="/compras" variant="ghost">
          Ver mis compras
        </ButtonLink>
      </div>
    </>
  );
}

const TONE_CLASSES: Record<Tone, string> = {
  success: 'bg-success-soft text-accent motion-safe:animate-pop',
  danger: 'bg-danger-soft text-danger motion-safe:animate-pop',
  warning: 'bg-warning-soft text-warning',
};

function Outcome({
  tone,
  title,
  icon,
  children,
}: {
  tone: Tone;
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 text-center">
      <span
        className={`flex size-18 items-center justify-center rounded-full ${TONE_CLASSES[tone]}`}
      >
        {icon}
      </span>
      <h1 className="text-[1.75rem] font-bold tracking-[-0.02em] motion-safe:animate-fade-in-up">
        {title}
      </h1>
      <p className="text-[0.9375rem] leading-normal text-muted motion-safe:animate-fade-in-up motion-safe:animate-delay-100">
        {children}
      </p>
    </div>
  );
}

type CookiePhase = 'closed' | 'opening' | 'open';

const prefersStillMotion = (): boolean =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;

const COOKIE_SHELL =
  'M4 30C4 14 18 4 36 4s32 10 32 26c-8-4-16-6-24-2-4 2-6 6-8 10-2-4-4-8-8-10-8-4-16-2-24 2z';

function FortuneCookie({ fortune }: { fortune: string }) {
  const [phase, setPhase] = useState<CookiePhase>('closed');
  const clipId = useId();
  const opening = phase === 'opening';

  const open = () => setPhase(prefersStillMotion() ? 'open' : 'opening');

  return (
    <div className="grid min-h-30 place-items-center rounded-lg border border-dashed border-[#c9b98f] bg-surface p-5 text-center">
      <div aria-live="polite" className="col-start-1 row-start-1">
        {phase !== 'closed' && (
          <p className="max-w-104 rounded-m border border-[#e9ddbe] bg-[#fffdf6] px-4 py-3.5 leading-normal motion-safe:animate-slip-unfold">
            {fortune}
          </p>
        )}
      </div>
      {phase !== 'open' && (
        <button
          type="button"
          onClick={open}
          onAnimationEnd={() => opening && setPhase('open')}
          disabled={opening}
          className="group col-start-1 row-start-1 flex flex-col items-center gap-2 rounded-lg text-[0.9375rem] font-semibold text-accent disabled:pointer-events-none"
        >
          <svg
            viewBox="0 0 72 48"
            aria-hidden="true"
            className="h-12 w-18 overflow-visible motion-safe:group-hover:animate-jiggle"
          >
            <defs>
              <clipPath id={`${clipId}-left`}>
                <rect x="0" y="0" width="36" height="48" />
              </clipPath>
              <clipPath id={`${clipId}-right`}>
                <rect x="36" y="0" width="36" height="48" />
              </clipPath>
            </defs>
            <g
              clipPath={`url(#${clipId}-left)`}
              className={
                opening
                  ? 'origin-bottom-right [transform-box:fill-box] motion-safe:animate-cookie-left'
                  : undefined
              }
            >
              <CookieShell />
            </g>
            <g
              clipPath={`url(#${clipId}-right)`}
              className={
                opening
                  ? 'origin-bottom-left [transform-box:fill-box] motion-safe:animate-cookie-right'
                  : undefined
              }
            >
              <CookieShell />
            </g>
          </svg>
          <span className={opening ? 'opacity-0 transition-opacity duration-200' : undefined}>
            Abrir su galleta de la fortuna
          </span>
        </button>
      )}
    </div>
  );
}

function CookieShell() {
  return (
    <>
      <path
        d={COOKIE_SHELL}
        fill="#e3b26b"
        stroke="#b9853d"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M36 38c-2-6-6-10-12-12"
        fill="none"
        stroke="#b9853d"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  );
}

function PurchaseDetails({ transaction }: { transaction: Transaction }) {
  const product = [transaction.productName, transaction.variantLabel].filter(Boolean).join(' · ');
  const brand = transaction.cardBrand
    ? (BRAND_NAMES[transaction.cardBrand] ?? transaction.cardBrand)
    : 'Tarjeta';

  return (
    <dl className="flex flex-col gap-2.5 rounded-lg border border-line bg-surface p-4 text-sm motion-safe:animate-fade-in motion-safe:animate-delay-150">
      <Row label="Referencia">
        <span className="font-mono text-[0.8125rem]">{transaction.reference}</span>
      </Row>
      <Row label="Producto">
        {product} × {transaction.quantity}
      </Row>
      {transaction.cardLastFour && (
        <Row label="Tarjeta">
          {brand} •••• {transaction.cardLastFour}
        </Row>
      )}
      <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2.5">
        <dt className="font-semibold">Total</dt>
        <dd className="font-display text-xl font-bold tabular-nums">
          {formatCop(transaction.totalInCents)}
        </dd>
      </div>
    </dl>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 text-muted">
      <dt>{label}</dt>
      <dd className="text-right font-medium text-ink">{children}</dd>
    </div>
  );
}

function LoadError({ notFound, onRetry }: { notFound: boolean; onRetry: () => void }) {
  if (notFound) {
    return (
      <div className="flex flex-col items-start gap-4">
        <h1 className="text-[1.75rem]">No encontramos este pago</h1>
        <p className="text-muted">Revise el enlace o vuelva a la tienda para hacer un pedido.</p>
        <ButtonLink to="/">Volver a la tienda</ButtonLink>
      </div>
    );
  }
  return (
    <Alert
      title="No pudimos consultar el estado del pago."
      action={<Button onClick={onRetry}>Reintentar</Button>}
    >
      Su pedido no se pierde. Revise su conexión e intente de nuevo.
    </Alert>
  );
}

const isNotFound = (error: unknown): boolean =>
  (error as { status?: unknown } | undefined)?.status === 404;

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-9"
    >
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      aria-hidden="true"
      className="size-8.5"
    >
      <path d="M7 7l10 10M17 7L7 17" />
    </svg>
  );
}

function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="size-8 rounded-full border-3 border-[#e9c98a] border-t-warning motion-safe:animate-spin"
    />
  );
}
