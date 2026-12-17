import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';
import type { LinkProps } from 'react-router';

import { cx } from '../lib/cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

const BASE =
  'inline-flex min-h-13 items-center justify-center gap-2 rounded-m px-5 text-base font-semibold no-underline transition-colors disabled:cursor-not-allowed';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-surface hover:bg-accent-strong hover:text-surface disabled:bg-disabled',
  secondary:
    'border border-control bg-surface text-accent hover:border-accent hover:text-accent-strong disabled:text-disabled',
  ghost: 'min-h-11 px-3 text-accent underline hover:text-accent-strong',
};

const buttonClasses = (variant: ButtonVariant = 'primary', className?: string) =>
  cx(BASE, VARIANTS[variant], className);

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
}

export function Button({ variant = 'primary', className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, className)} {...props} />;
}

interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant;
}

export function ButtonLink({ variant = 'primary', className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, className as string | undefined)} {...props} />;
}
