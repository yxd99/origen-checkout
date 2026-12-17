export interface CardExpiry {
  month: number;
  year: number;
}

const EXPIRY_PATTERN = /^(0[1-9]|1[0-2])\/(\d{2})$/;

export function parseExpiry(value: string): CardExpiry | null {
  const match = EXPIRY_PATTERN.exec(value.trim());
  if (!match) return null;
  return { month: Number(match[1]), year: 2000 + Number(match[2]) };
}

export function isCardExpired(expiry: CardExpiry, now: Date = new Date()): boolean {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (expiry.year !== currentYear) return expiry.year < currentYear;
  return expiry.month < currentMonth;
}
