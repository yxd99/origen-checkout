export interface VariantOption {
  name: string;
  value: string;
}

export interface ProductVariant {
  id: string;
  sku: string;
  options: VariantOption[];
  priceInCents: number;
  stock: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  currency: string;
  fromPriceInCents: number;
  totalStock: number;
  variants: ProductVariant[];
}

export const LOW_STOCK_THRESHOLD = 5;

export const hasVariants = (product: Product): boolean =>
  product.variants.some((variant) => variant.options.length > 0);

export const presentationSummary = (product: Product): string | null => {
  if (!hasVariants(product)) return null;
  const values = product.variants
    .map((variant) => variant.options[0]?.value)
    .filter((value): value is string => value !== undefined);
  return [...new Set(values)].join(' · ');
};

export const isLowStock = (units: number): boolean => units > 0 && units <= LOW_STOCK_THRESHOLD;

export const availabilityLabel = (units: number): string => {
  if (units === 0) return 'Agotado';
  if (units === 1) return 'Queda 1';
  if (isLowStock(units)) return `Quedan ${units}`;
  return `${units} disponibles`;
};
