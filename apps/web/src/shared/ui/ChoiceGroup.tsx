import { useId } from 'react';

interface ChoiceGroupProps {
  legend: string;
  options: string[];
  value: string | undefined;
  onChange: (value: string) => void;
}

export function ChoiceGroup({ legend, options, value, onChange }: ChoiceGroupProps) {
  const name = useId();

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option}
            className="flex min-h-11 cursor-pointer items-center rounded-m border border-control bg-surface px-4.5 text-[0.9375rem] transition-colors hover:border-accent has-checked:border-accent has-checked:bg-accent-soft has-checked:shadow-[inset_0_0_0_0.0625rem_var(--color-accent)] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={option === value}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
