import type { CardBrand } from '@repo/shared';

import { CardBrandMark } from '../../../shared/ui/CardBrandMark';
import { cx } from '../../../shared/lib/cx';

interface CardPreviewProps {
  number: string;
  holder: string;
  expiry: string;
  brand: CardBrand | null;
  className?: string;
}

export function CardPreview({ number, holder, expiry, brand, className }: CardPreviewProps) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        'flex min-h-47 flex-col justify-between gap-4 rounded-xl bg-accent p-5 text-surface',
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <span className="h-7.5 w-10 rounded-sm bg-[#d9c48a]" />
        <CardBrandMark brand={brand} tone="inverse" />
      </div>
      <span className="font-mono text-[1.1875rem] tracking-[0.08em]">
        {number || '•••• •••• •••• ••••'}
      </span>
      <div className="flex justify-between gap-4 text-xs tracking-[0.06em] uppercase">
        <span className="truncate">{holder || 'Nombre del titular'}</span>
        <span>{expiry || 'MM/AA'}</span>
      </div>
    </div>
  );
}
