import { describe, expect, it, jest } from '@jest/globals';

import type { PrismaService } from '../../../../shared/infrastructure/database/prisma.service';
import { PrismaProductRepository } from '../prisma-product.repository';

const timestamps = {
  createdAt: new Date('2026-12-16T00:00:00Z'),
  updatedAt: new Date('2026-12-16T00:00:00Z'),
};

const variantRow = {
  id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9c03',
  productId: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9b10',
  sku: 'cafe-sierra-nevada-500g-grano',
  options: [
    { name: 'Presentación', value: '500 g' },
    { name: 'Molienda', value: 'En grano' },
  ],
  priceInCents: 4_800_000,
  stock: 25,
  position: 2,
  ...timestamps,
};

const row = {
  id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9b10',
  slug: 'cafe-sierra-nevada',
  name: 'Café Sierra Nevada',
  description: 'Café de origen',
  imageUrl: '/images/products/cafe-sierra-nevada.webp',
  currency: 'COP',
  ...timestamps,
  variants: [variantRow],
};

const withVariants = { variants: { orderBy: { position: 'asc' } } };

function repositoryWith(delegates: Record<string, unknown>) {
  return new PrismaProductRepository(delegates as unknown as PrismaService);
}

describe('PrismaProductRepository', () => {
  it('maps rows to domain products with their variants, ordered by name', async () => {
    const findMany = jest.fn(async (_query: unknown) => [row]);

    const result = await repositoryWith({ product: { findMany } }).findAll();

    expect(findMany).toHaveBeenCalledWith({ orderBy: { name: 'asc' }, include: withVariants });
    expect(result.unwrapOr([])).toEqual([
      {
        id: row.id,
        slug: row.slug,
        name: row.name,
        description: row.description,
        imageUrl: row.imageUrl,
        currency: 'COP',
        variants: [
          {
            id: variantRow.id,
            sku: variantRow.sku,
            options: variantRow.options,
            priceInCents: 4_800_000,
            stock: 25,
          },
        ],
      },
    ]);
  });

  it('treats malformed variant options as no options', async () => {
    const broken = { ...row, variants: [{ ...variantRow, options: { size: '500 g' } }] };

    const result = await repositoryWith({ product: { findUnique: async () => broken } }).findById(
      row.id,
    );

    expect(result.isOk() && result.value?.variants[0]?.options).toEqual([]);
  });

  it('returns null when the product does not exist', async () => {
    const result = await repositoryWith({ product: { findUnique: async () => null } }).findById(
      row.id,
    );

    expect(result.isOk() && result.value).toBeNull();
  });

  it('returns the product by id with its variants', async () => {
    const findUnique = jest.fn(async (_query: unknown) => row);

    const result = await repositoryWith({ product: { findUnique } }).findById(row.id);

    expect(findUnique).toHaveBeenCalledWith({ where: { id: row.id }, include: withVariants });
    expect(result.isOk() && result.value?.slug).toBe(row.slug);
  });

  it('finds a variant together with its product', async () => {
    const findUnique = jest.fn(async (_query: unknown) => ({ ...variantRow, product: row }));

    const result = await repositoryWith({ productVariant: { findUnique } }).findVariant(
      variantRow.id,
    );

    expect(findUnique).toHaveBeenCalledWith({
      where: { id: variantRow.id },
      include: { product: { include: withVariants } },
    });
    expect(result.isOk() && result.value?.product.id).toBe(row.id);
    expect(result.isOk() && result.value?.variant.sku).toBe(variantRow.sku);
  });

  it('returns null when the variant does not exist', async () => {
    const result = await repositoryWith({
      productVariant: { findUnique: async () => null },
    }).findVariant(variantRow.id);

    expect(result.isOk() && result.value).toBeNull();
  });

  it('turns database failures into a persistence error', async () => {
    const failing = async () => {
      throw new Error('connection refused');
    };

    const all = await repositoryWith({ product: { findMany: failing } }).findAll();
    const one = await repositoryWith({
      product: { findUnique: () => Promise.reject('timeout') },
    }).findById(row.id);
    const variant = await repositoryWith({ productVariant: { findUnique: failing } }).findVariant(
      variantRow.id,
    );

    expect(all.isErr() && all.error.code).toBe('PERSISTENCE_ERROR');
    expect(one.isErr() && one.error.code).toBe('PERSISTENCE_ERROR');
    expect(variant.isErr() && variant.error.code).toBe('PERSISTENCE_ERROR');
  });
});
