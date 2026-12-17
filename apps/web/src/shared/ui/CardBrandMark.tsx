import { CardBrand } from '@repo/shared';

interface CardBrandMarkProps {
  brand: CardBrand | null;
  tone?: 'default' | 'inverse';
}

export function CardBrandMark({ brand, tone = 'default' }: CardBrandMarkProps) {
  if (brand === CardBrand.Visa) {
    return tone === 'inverse' ? (
      <span role="img" aria-label="VISA" className="text-xl font-bold italic">
        VISA
      </span>
    ) : (
      <span
        role="img"
        aria-label="VISA"
        className="rounded-sm bg-[#1a1f71] px-2 py-0.5 text-[0.8125rem] font-bold tracking-wider text-surface italic"
      >
        VISA
      </span>
    );
  }
  if (brand === CardBrand.Mastercard) {
    return (
      <svg role="img" aria-label="Mastercard" viewBox="0 0 38 24" className="h-6 w-auto">
        <circle cx="14" cy="12" r="9" fill="#EB001B" />
        <circle cx="24" cy="12" r="9" fill="#F79E1B" />
        <path d="M19 4.6a9 9 0 0 1 0 14.8 9 9 0 0 1 0-14.8Z" fill="#FF5F00" />
      </svg>
    );
  }
  return null;
}
