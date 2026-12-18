import type { CardBrand } from '@repo/shared';
import { useEffect, useId, useRef, useState } from 'react';

import { formatCop } from '../../../shared/lib/money';
import { Alert } from '../../../shared/ui/Alert';
import { Button } from '../../../shared/ui/Button';
import { formatPhone } from '../../../shared/lib/phone';
import { BeanMark } from '../../../shared/ui/BeanMark';
import { LockIcon } from '../../../shared/ui/LockIcon';

import { PaymentStep } from './usePlaceOrder';

export interface OrderSummary {
  productName: string;
  variantLabel: string | null;
  quantity: number;
  unitPriceInCents: number;
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
  recipient: string;
  email: string;
  phoneNumber: string;
  address: string;
  city: string;
  cardBrand: CardBrand | null;
  cardLastFour: string;
  installments: number;
  acceptancePermalink: string;
  personalDataAuthPermalink: string;
}

interface SummaryDialogProps {
  summary: OrderSummary;
  productLine: string;
  step: PaymentStep | null;
  error: string | null;
  onPay: () => void;
  onClose: () => void;
}

const BRAND_NAMES: Record<CardBrand, string> = { VISA: 'VISA', MASTERCARD: 'Mastercard' };
const ROW = 'flex justify-between gap-3 text-sm text-muted';
const VALUE = 'font-medium text-ink tabular-nums';
const BOX_LABEL = 'text-xs font-semibold tracking-[0.06em] text-muted uppercase';

export function SummaryDialog({
  summary,
  productLine,
  step,
  error,
  onPay,
  onClose,
}: SummaryDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const contactId = useId();
  const [accepted, setAccepted] = useState(false);
  const paying = step !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const brand = summary.cardBrand ? `${BRAND_NAMES[summary.cardBrand]} ` : '';

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        if (paying) event.preventDefault();
      }}
      className="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-full overscroll-contain rounded-t-xl bg-surface text-ink shadow-[0_-0.5rem_2.5rem_rgb(27_26_23/0.18)] backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-scrim sm:my-auto sm:w-[min(30rem,calc(100%-2rem))] sm:rounded-xl"
    >
      <div className="flex flex-col gap-3.5 px-4 pt-2 pb-5 sm:p-6">
        <span
          aria-hidden="true"
          className="h-1 w-10 self-center rounded-full bg-control sm:hidden"
        />
        <header className="flex items-center justify-between gap-4">
          <h1 id={titleId} className="text-[1.375rem]">
            {paying ? 'Procesando su pago' : 'Revise su pedido'}
          </h1>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            disabled={paying}
            aria-label="Cerrar resumen"
            className="-mr-2 flex size-11 items-center justify-center rounded-m text-ink hover:text-accent disabled:text-disabled"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
              className="size-5"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        {step ? (
          <PaymentProgress step={step} totalInCents={summary.totalInCents} />
        ) : (
          <>
            <dl className="flex flex-col gap-2">
              <div className={ROW}>
                <dt>
                  {productLine} × {summary.quantity}
                </dt>
                <dd className={VALUE}>{formatCop(summary.productAmountInCents)}</dd>
              </div>
              <div className={ROW}>
                <dt>Tarifa base</dt>
                <dd className={VALUE}>{formatCop(summary.baseFeeInCents)}</dd>
              </div>
              <div className={ROW}>
                <dt>Envío a domicilio</dt>
                <dd className={VALUE}>{formatCop(summary.deliveryFeeInCents)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2.5">
                <dt className="text-[0.9375rem] font-semibold">Total</dt>
                <dd className="font-display text-[1.625rem] font-bold tabular-nums">
                  {formatCop(summary.totalInCents)}
                </dd>
              </div>
            </dl>

            <div className="grid grid-cols-2 gap-3 rounded-lg bg-ground p-3">
              <div className="flex min-w-0 flex-col gap-1">
                <span className={BOX_LABEL}>Tarjeta</span>
                <span className="text-sm">
                  {brand}•••• {summary.cardLastFour}
                </span>
                <span className="text-[0.8125rem] text-muted">
                  {summary.installments === 1 ? '1 cuota' : `${summary.installments} cuotas`}
                </span>
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <span className={BOX_LABEL}>Entrega</span>
                <span className="text-sm break-words">{summary.address}</span>
                <span className="text-[0.8125rem] text-muted">{summary.city}</span>
              </div>
              <div
                role="group"
                aria-labelledby={contactId}
                className="col-span-2 flex min-w-0 flex-col gap-1 border-t border-line pt-3"
              >
                <span id={contactId} className={BOX_LABEL}>
                  Contacto
                </span>
                <span className="text-sm">{summary.recipient}</span>
                <span className="flex flex-wrap gap-x-2 text-[0.8125rem] text-muted">
                  <span className="break-all">{summary.email}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatPhone(summary.phoneNumber)}</span>
                </span>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-[1.45]">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(event) => setAccepted(event.target.checked)}
                className="size-5.5 shrink-0 accent-accent"
              />
              <span>
                Acepto los{' '}
                <a
                  href={summary.acceptancePermalink}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  términos y condiciones
                </a>{' '}
                y autorizo el{' '}
                <a
                  href={summary.personalDataAuthPermalink}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  tratamiento de mis datos personales
                </a>
                .
              </span>
            </label>

            {error && <Alert title={error} />}

            <Button onClick={onPay} disabled={!accepted}>
              <LockIcon className="size-4.5" />
              Pagar {formatCop(summary.totalInCents)}
            </Button>
          </>
        )}
        <p className="text-center text-xs leading-[1.45] text-muted">
          Los datos de su tarjeta viajan directo a la pasarela de pagos. Nunca los almacenamos.
        </p>
      </div>
    </dialog>
  );
}

const STEPS: { step: PaymentStep; label: string; status: string }[] = [
  { step: PaymentStep.Card, label: 'Validar la tarjeta', status: 'Validando su tarjeta…' },
  { step: PaymentStep.Confirm, label: 'Confirmar el pago', status: 'Confirmando el pago…' },
];

function PaymentProgress({ step, totalInCents }: { step: PaymentStep; totalInCents: number }) {
  const current = STEPS.findIndex((item) => item.step === step);

  return (
    <div className="flex flex-col items-center gap-5 py-4 text-center transition-opacity duration-300 starting:opacity-0 motion-reduce:transition-none">
      <span className="relative flex size-20 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-4 border-line border-t-accent motion-safe:animate-spin"
        />
        <BeanMark className="h-9 w-auto text-accent motion-safe:animate-pulse" />
      </span>

      <div role="status" className="flex flex-col gap-1">
        <p className="font-display text-lg font-semibold">{STEPS[current]!.status}</p>
        <p className="text-sm text-muted">
          Total {formatCop(totalInCents)}. Esto toma unos segundos.
        </p>
      </div>

      <ol className="flex w-full max-w-64 flex-col gap-2.5 text-left text-sm">
        {STEPS.map((item, index) => {
          const done = index < current;
          const active = index === current;
          return (
            <li
              key={item.step}
              aria-current={active ? 'step' : undefined}
              className={
                active || done
                  ? 'flex items-center gap-2.5 text-ink'
                  : 'flex items-center gap-2.5 text-muted'
              }
            >
              <span
                aria-hidden="true"
                className={
                  done
                    ? 'flex size-5 items-center justify-center rounded-full bg-accent text-surface'
                    : active
                      ? 'size-5 rounded-full border-2 border-accent motion-safe:animate-pulse'
                      : 'size-5 rounded-full border-2 border-line'
                }
              >
                {done && (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-3"
                  >
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                )}
              </span>
              <span className={active ? 'font-medium' : undefined}>
                {item.label}
                {done && <span className="sr-only"> (listo)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
