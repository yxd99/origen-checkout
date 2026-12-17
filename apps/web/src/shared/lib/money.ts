const pesos = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export const formatCop = (cents: number): string => pesos.format(cents / 100).replace(/\s/u, ' ');
