import type { Product, ProductVariant } from './product';

export interface OptionGroup {
  name: string;
  values: string[];
}

export const optionGroups = (product: Product): OptionGroup[] => {
  const groups = new Map<string, Set<string>>();
  for (const variant of product.variants) {
    for (const option of variant.options) {
      const values = groups.get(option.name) ?? new Set<string>();
      values.add(option.value);
      groups.set(option.name, values);
    }
  }
  return [...groups].map(([name, values]) => ({ name, values: [...values] }));
};

export const defaultVariant = (product: Product): ProductVariant | undefined =>
  product.variants.find((variant) => variant.stock > 0) ?? product.variants[0];

export const findVariant = (product: Product, variantId: string): ProductVariant | undefined =>
  product.variants.find((variant) => variant.id === variantId);

const optionValue = (variant: ProductVariant, name: string): string | undefined =>
  variant.options.find((option) => option.name === name)?.value;

export const selectOption = (
  product: Product,
  current: ProductVariant,
  name: string,
  value: string,
): ProductVariant => {
  const candidates = product.variants.filter((variant) => optionValue(variant, name) === value);
  const sameOtherChoices = candidates.find((variant) =>
    variant.options.every(
      (option) => option.name === name || optionValue(current, option.name) === option.value,
    ),
  );
  return sameOtherChoices ?? candidates[0] ?? current;
};

export const variantLabel = (variant: ProductVariant): string | null =>
  variant.options.length > 0 ? variant.options.map((option) => option.value).join(' · ') : null;
