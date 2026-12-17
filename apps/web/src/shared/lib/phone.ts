export const formatPhone = (value: string): string => {
  const digits = value.replace(/\D/g, '');
  return digits.length === 10
    ? `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`
    : value.trim();
};
