import { cx } from '../../../shared/lib/cx';
import { availabilityLabel, isLowStock } from '../model/product';

export function StockNote({ units, className }: { units: number; className?: string }) {
  return (
    <span
      className={cx(
        'text-[0.8125rem]',
        isLowStock(units) || units === 0 ? 'font-semibold text-warning' : 'text-muted',
        className,
      )}
    >
      {availabilityLabel(units)}
    </span>
  );
}
