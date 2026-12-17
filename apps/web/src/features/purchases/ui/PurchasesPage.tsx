import { TransactionStatus } from '@repo/shared';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { cx } from '../../../shared/lib/cx';
import { formatDateTime } from '../../../shared/lib/date';
import { formatCop } from '../../../shared/lib/money';
import { ButtonLink } from '../../../shared/ui/Button';
import { ReceiptIcon } from '../../../shared/ui/ReceiptIcon';
import type { Purchase } from '../model/purchases.slice';
import { purchasesCleared, selectPurchases } from '../model/purchases.slice';
import { refreshPendingPurchases } from '../model/refresh-pending';
import { ClearHistoryDialog } from './ClearHistoryDialog';

const SUCCESS = 'bg-success-soft text-accent-strong';
const WARNING = 'bg-warning-soft text-warning';
const DANGER = 'bg-danger-soft text-danger';

const STATUS_BADGES: Record<TransactionStatus, { label: string; className: string }> = {
  [TransactionStatus.Approved]: { label: 'Aprobado', className: SUCCESS },
  [TransactionStatus.Pending]: { label: 'Pendiente', className: WARNING },
  [TransactionStatus.Declined]: { label: 'Rechazado', className: DANGER },
  [TransactionStatus.Voided]: { label: 'Anulado', className: DANGER },
  [TransactionStatus.Error]: { label: 'Con error', className: DANGER },
};

interface Filter {
  label: string;
  matches: (status: TransactionStatus) => boolean;
}

const ALL: Filter = { label: 'Todas', matches: () => true };
const FILTERS: Filter[] = [
  ALL,
  { label: 'Aprobadas', matches: (status) => status === TransactionStatus.Approved },
  { label: 'Pendientes', matches: (status) => status === TransactionStatus.Pending },
  {
    label: 'No aprobadas',
    matches: (status) =>
      status !== TransactionStatus.Approved && status !== TransactionStatus.Pending,
  },
];

export function PurchasesPage() {
  const dispatch = useAppDispatch();
  const purchases = useAppSelector(selectPurchases);
  const [filter, setFilter] = useState(ALL);
  const [confirming, setConfirming] = useState(false);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    dispatch(refreshPendingPurchases());
  }, [dispatch]);

  const clear = () => {
    setConfirming(false);
    setCleared(true);
    dispatch(purchasesCleared());
  };

  const empty = purchases.length === 0;
  const shown = purchases.filter(({ status }) => filter.matches(status));

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 sm:gap-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[1.75rem] tracking-[-0.02em] sm:text-[2rem]">Mis compras</h1>
          <p className="text-sm leading-normal text-muted sm:text-[0.9375rem]">
            Guardadas solo en este navegador. No incluyen datos de su tarjeta.
          </p>
        </div>
        {!empty && (
          <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
            {FILTERS.map((option) => (
              <button
                key={option.label}
                type="button"
                aria-pressed={option === filter}
                onClick={() => setFilter(option)}
                className={cx(
                  'min-h-11 rounded-full border px-4 text-sm font-medium transition-colors',
                  option === filter
                    ? 'border-accent bg-accent text-surface'
                    : 'border-control bg-surface text-ink hover:border-accent',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {empty ? (
        <EmptyHistory focused={cleared} />
      ) : (
        <>
          {shown.length > 0 ? (
            <ul
              aria-label="Compras"
              className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-3"
            >
              {shown.map((purchase) => (
                <li key={purchase.id}>
                  <PurchaseCard purchase={purchase} />
                </li>
              ))}
            </ul>
          ) : (
            <p role="status" className="py-8 text-center text-muted">
              No tiene compras con este estado.
            </p>
          )}
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="min-h-11 self-center rounded-sm px-2 text-sm font-medium text-danger underline lg:-ml-2 lg:self-start"
          >
            Borrar historial de este navegador
          </button>
        </>
      )}

      {confirming && <ClearHistoryDialog onConfirm={clear} onClose={() => setConfirming(false)} />}
    </div>
  );
}

function PurchaseCard({ purchase }: { purchase: Purchase }) {
  const badge = STATUS_BADGES[purchase.status];
  return (
    <Link
      to={`/estado/${purchase.id}`}
      className="flex h-full flex-col gap-2.5 rounded-lg border border-line bg-surface p-4 text-ink no-underline transition-colors hover:border-accent hover:text-ink"
    >
      <div className="flex items-center justify-between gap-3">
        <time dateTime={purchase.createdAt} className="text-[0.8125rem] text-muted">
          {formatDateTime(purchase.createdAt)}
        </time>
        <span
          className={cx('shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold', badge.className)}
        >
          {badge.label}
        </span>
      </div>
      <div className="flex flex-col gap-0.5">
        <h2 className="font-body text-base font-semibold tracking-normal">
          {purchase.productName}
        </h2>
        <p className="text-sm text-muted">
          {purchase.variantLabel
            ? `${purchase.variantLabel} × ${purchase.quantity}`
            : `Cantidad: ${purchase.quantity}`}
        </p>
      </div>
      <div className="mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-1 border-t border-line pt-2.5">
        <span className="font-mono text-xs text-muted">{purchase.reference}</span>
        <span className="font-display text-lg font-bold tabular-nums">
          {formatCop(purchase.totalInCents)}
        </span>
      </div>
    </Link>
  );
}

function EmptyHistory({ focused }: { focused: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focused) heading.current?.focus();
  }, [focused]);

  return (
    <div className="flex flex-col items-center gap-3.5 rounded-lg border border-dashed border-control bg-surface px-4 py-12 text-center">
      <span className="flex size-18 items-center justify-center rounded-full bg-accent-soft text-accent">
        <ReceiptIcon className="size-8" />
      </span>
      <h2 ref={heading} tabIndex={-1} className="text-xl outline-none sm:text-[1.375rem]">
        Aún no tiene compras
      </h2>
      <p className="max-w-96 text-[0.9375rem] leading-normal text-muted">
        Cuando pague un pedido desde este navegador, aparecerá aquí con su estado.
      </p>
      <ButtonLink to="/" className="w-full sm:w-auto">
        Ver el catálogo
      </ButtonLink>
    </div>
  );
}
