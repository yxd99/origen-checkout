import { cx } from '../lib/cx';

interface LogoProps {
  name: string;
  className?: string;
}

export function Logo({ name, className }: LogoProps) {
  return (
    <span
      className={cx(
        'inline-flex items-baseline font-display font-bold tracking-[-0.02em] text-ink',
        className,
      )}
    >
      <span className="sr-only">{name}</span>
      <svg
        viewBox="1.5 0.5 29 31"
        aria-hidden="true"
        className="mr-[0.02em] h-[0.76em] w-auto self-baseline translate-y-[0.02em] text-accent"
      >
        <ellipse
          cx="16"
          cy="16"
          rx="12"
          ry="13"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
        />
        <path
          d="M14.4 7c-2 4.6 4 9.6-.8 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <span aria-hidden="true">{name.slice(1)}</span>
    </span>
  );
}
