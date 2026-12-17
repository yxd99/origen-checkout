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
  variants: ProductVariant[];
}

export interface ProductSelection {
  product: Product;
  variant: ProductVariant;
}

export const fromPriceInCents = (product: Product): number =>
  Math.min(...product.variants.map((variant) => variant.priceInCents));

export const totalStock = (product: Product): number =>
  product.variants.reduce((total, variant) => total + variant.stock, 0);

export const variantLabel = (variant: ProductVariant): string | null =>
  variant.options.length > 0 ? variant.options.map((option) => option.value).join(' · ') : null;
