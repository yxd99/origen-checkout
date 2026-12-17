import { calculateCheckoutTotal } from '@repo/shared';

import { formatCop } from '../../../shared/lib/money';

interface OrderTotalsProps {
  unitPriceInCents: number;
  quantity: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
}

const ROW = 'flex justify-between gap-4 text-[0.9375rem] text-muted';
const VALUE = 'font-medium text-ink tabular-nums';

export function OrderTotals(props: OrderTotalsProps) {
  const total = calculateCheckoutTotal(props);
  const units = props.quantity === 1 ? '1 unidad' : `${props.quantity} unidades`;

  return (
    <dl className="flex flex-col gap-2">
      <div className={ROW}>
        <dt>Producto ({units})</dt>
        <dd className={VALUE}>{formatCop(total.productAmountInCents)}</dd>
      </div>
      <div className={ROW}>
        <dt>Tarifa base</dt>
        <dd className={VALUE}>{formatCop(total.baseFeeInCents)}</dd>
      </div>
      <div className={ROW}>
        <dt>Envío a domicilio</dt>
        <dd className={VALUE}>{formatCop(total.deliveryFeeInCents)}</dd>
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-line pt-3">
        <dt className="font-semibold">Total</dt>
        <dd className="font-display text-2xl font-bold tabular-nums">
          {formatCop(total.totalInCents)}
        </dd>
      </div>
    </dl>
  );
}
