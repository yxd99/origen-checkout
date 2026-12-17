import type { Product, ProductVariant } from '../../src/products/domain/product';
import type { ProductRepository } from '../../src/products/domain/product.repository';
import { AsyncResult, err, ok } from '../../src/shared/domain/result';

const coffeeVariant = (
  suffix: string,
  size: string,
  grind: string,
  priceInCents: number,
  stock: number,
): ProductVariant => ({
  id: `0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9c${suffix}`,
  sku: `cafe-sierra-nevada-${size.replace(' ', '')}-${grind === 'En grano' ? 'grano' : 'molido'}`,
  options: [
    { name: 'Presentación', value: size },
    { name: 'Molienda', value: grind },
  ],
  priceInCents,
  stock,
});

export const coffee: Product = {
  id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9b10',
  slug: 'cafe-sierra-nevada',
  name: 'Café Sierra Nevada',
  description: 'Café de origen',
  imageUrl: '/images/products/cafe-sierra-nevada.webp',
  currency: 'COP',
  variants: [
    coffeeVariant('01', '250 g', 'En grano', 2_600_000, 30),
    coffeeVariant('02', '250 g', 'Molido', 2_600_000, 18),
    coffeeVariant('03', '500 g', 'En grano', 4_800_000, 25),
    coffeeVariant('04', '500 g', 'Molido', 4_800_000, 4),
  ],
};

export const filters: Product = {
  id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9b11',
  slug: 'filtros-papel-100-unidades',
  name: 'Filtros de papel x 100',
  description: 'Filtros sin blanquear',
  imageUrl: '/images/products/filtros-papel-100-unidades.webp',
  currency: 'COP',
  variants: [
    {
      id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9d01',
      sku: 'filtros-papel-100-unidades',
      options: [],
      priceInCents: 3_200_000,
      stock: 40,
    },
  ],
};

export function productRepositoryWith(products: Product[]): ProductRepository {
  return {
    findAll: () => AsyncResult.from(ok(products)),
    findById: (id) => AsyncResult.from(ok(products.find((product) => product.id === id) ?? null)),
    findVariant: (variantId) => {
      const product = products.find((candidate) =>
        candidate.variants.some((variant) => variant.id === variantId),
      );
      const variant = product?.variants.find((candidate) => candidate.id === variantId);
      return AsyncResult.from(ok(product && variant ? { product, variant } : null));
    },
  };
}

const unavailable = () =>
  AsyncResult.from(err({ code: 'PERSISTENCE_ERROR' as const, message: 'Database unavailable' }));

export const failingProductRepository: ProductRepository = {
  findAll: unavailable,
  findById: unavailable,
  findVariant: unavailable,
};
