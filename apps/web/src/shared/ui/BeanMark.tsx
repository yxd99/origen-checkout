interface BeanMarkProps {
  className?: string;
}

export function BeanMark({ className }: BeanMarkProps) {
  return (
    <svg viewBox="1.5 0.5 29 31" aria-hidden="true" className={className}>
      <ellipse cx="16" cy="16" rx="12" ry="13" fill="none" stroke="currentColor" strokeWidth="5" />
      <path
        d="M14.4 7c-2 4.6 4 9.6-.8 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
