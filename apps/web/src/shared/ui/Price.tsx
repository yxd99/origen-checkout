import { formatCop } from '../lib/money';
import { cx } from '../lib/cx';

type PriceSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZES: Record<PriceSize, string> = {
  sm: 'text-[0.9375rem] font-medium',
  md: 'text-[1.0625rem] font-semibold',
  lg: 'font-display text-2xl font-bold',
  xl: 'font-display text-[1.75rem] font-bold',
};

interface PriceProps {
  cents: number;
  size?: PriceSize;
  from?: boolean;
  className?: string;
}

export function Price({ cents, size = 'md', from = false, className }: PriceProps) {
  const amount = <span className={cx(SIZES[size], 'text-ink')}>{formatCop(cents)}</span>;
  if (!from) return <span className={className}>{amount}</span>;
  return <span className={cx('text-sm text-muted', className)}>Desde {amount}</span>;
}
