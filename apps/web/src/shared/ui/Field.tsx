import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';

import { cx } from '../lib/cx';

interface FieldShellProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: (describedBy: string | undefined) => ReactNode;
  className?: string;
}

const CONTROL =
  'min-h-12 w-full rounded-m border border-control bg-surface px-3.5 text-base text-ink placeholder:text-muted aria-invalid:border-danger aria-invalid:bg-danger-soft/40 disabled:bg-sand';

function FieldShell({ id, label, hint, error, children, className }: FieldShellProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children(describedBy)}
      {hint && (
        <p id={hintId} className="text-[0.8125rem] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-[0.8125rem] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  adornment?: ReactNode;
  fieldClassName?: string;
}

export function TextField({
  id,
  label,
  hint,
  error,
  adornment,
  fieldClassName,
  className,
  ...input
}: TextFieldProps) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={fieldClassName}>
      {(describedBy) => (
        <div className="relative">
          <input
            id={id}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={describedBy}
            className={cx(CONTROL, adornment !== undefined && 'pr-20', className)}
            {...input}
          />
          {adornment !== undefined && (
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
              {adornment}
            </span>
          )}
        </div>
      )}
    </FieldShell>
  );
}

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  placeholder?: string;
  options: readonly { value: string; label: string }[];
  fieldClassName?: string;
}

export function SelectField({
  id,
  label,
  hint,
  error,
  placeholder,
  options,
  fieldClassName,
  className,
  ...select
}: SelectFieldProps) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={fieldClassName}>
      {(describedBy) => (
        <div className="relative">
          <select
            id={id}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={describedBy}
            className={cx(CONTROL, 'appearance-none pr-11', className)}
            {...select}
          >
            {placeholder !== undefined && <option value="">{placeholder}</option>}
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted"
          >
            <path
              d="m4 6 4 4 4-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}
    </FieldShell>
  );
}
