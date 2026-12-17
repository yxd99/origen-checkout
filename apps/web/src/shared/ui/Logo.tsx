import { cx } from '../lib/cx';

import { BeanMark } from './BeanMark';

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
      <BeanMark className="mr-[0.02em] h-[0.76em] w-auto self-baseline translate-y-[0.02em] text-accent" />
      <span aria-hidden="true">{name.slice(1)}</span>
    </span>
  );
}
