export function ReceiptIcon({ className = 'size-4.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M6.5 3h12v18L16 19.5 13.5 21 11 19.5 8.5 21 6.5 19.5z" />
      <path d="M9.5 8h6M9.5 12h6M9.5 16h3.5" />
    </svg>
  );
}
