import { cx } from '../lib/cx';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx('animate-pulse rounded-lg bg-sand motion-reduce:animate-none', className)}
    />
  );
}
