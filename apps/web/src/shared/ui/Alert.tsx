import type { ReactNode } from 'react';

import { cx } from '../lib/cx';

type AlertTone = 'danger' | 'warning' | 'info';

const TONES: Record<AlertTone, string> = {
  danger: 'bg-danger-soft',
  warning: 'bg-warning-soft',
  info: 'bg-accent-soft',
};

interface AlertProps {
  title: string;
  tone?: AlertTone;
  children?: ReactNode;
  action?: ReactNode;
}

export function Alert({ title, tone = 'danger', children, action }: AlertProps) {
  return (
    <div role="alert" className={cx('flex flex-col items-start gap-3 rounded-lg p-5', TONES[tone])}>
      <p className="font-semibold">{title}</p>
      {children && <div className="text-sm text-muted">{children}</div>}
      {action}
    </div>
  );
}
