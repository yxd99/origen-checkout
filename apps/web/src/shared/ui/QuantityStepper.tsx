import { useId } from 'react';

interface QuantityStepperProps {
  value: number;
  min?: number;
  max: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}

const STEP =
  'flex size-11 items-center justify-center rounded-m border border-control bg-surface text-xl text-ink hover:border-accent disabled:cursor-not-allowed disabled:border-control disabled:text-disabled';

export function QuantityStepper({
  value,
  min = 1,
  max,
  disabled = false,
  onChange,
}: QuantityStepperProps) {
  const labelId = useId();

  return (
    <div role="group" aria-labelledby={labelId} className="flex items-center gap-3">
      <span id={labelId} className="text-sm font-semibold">
        Cantidad
      </span>
      <button
        type="button"
        aria-label="Quitar una unidad"
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
        className={STEP}
      >
        −
      </button>
      <output aria-live="polite" className="min-w-6 text-center text-lg font-semibold tabular-nums">
        {value}
      </output>
      <button
        type="button"
        aria-label="Agregar una unidad"
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
        className={STEP}
      >
        +
      </button>
    </div>
  );
}
