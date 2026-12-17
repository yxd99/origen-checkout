import { describe, expect, it, jest } from '@jest/globals';

import type { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';
import { PrismaProductRepository } from '../prisma-product.repository.js';

const row = {
  id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9b10',
  slug: 'cafe-sierra-nevada-500g',
  name: 'Café Sierra Nevada 500 g',
  description: 'Café de origen',
  imageUrl: '/images/products/cafe-sierra-nevada-500g.webp',
  priceInCents: 4_800_000,
  currency: 'COP',
  stock: 25,
  createdAt: new Date('2026-12-16T00:00:00Z'),
  updatedAt: new Date('2026-12-16T00:00:00Z'),
};

function repositoryWith(product: Record<string, unknown>) {
  return new PrismaProductRepository({ product } as unknown as PrismaService);
}

describe('PrismaProductRepository', () => {
  it('maps rows to domain products ordered by name', async () => {
    const findMany = jest.fn(async (_query: unknown) => [row]);

    const result = await repositoryWith({ findMany }).findAll();

    expect(findMany).toHaveBeenCalledWith({ orderBy: { name: 'asc' } });
    expect(result.unwrapOr([])).toEqual([
      expect.not.objectContaining({ createdAt: expect.anything() }),
    ]);
    expect(result.unwrapOr([])[0]).toMatchObject({ id: row.id, stock: 25 });
  });

  it('returns null when the product does not exist', async () => {
    const result = await repositoryWith({ findUnique: async () => null }).findById(row.id);

    expect(result.isOk() && result.value).toBeNull();
  });

  it('returns the product by id', async () => {
    const result = await repositoryWith({ findUnique: async () => row }).findById(row.id);

    expect(result.isOk() && result.value?.slug).toBe(row.slug);
  });

  it('turns database failures into a persistence error', async () => {
    const failing = async () => {
      throw new Error('connection refused');
    };

    const all = await repositoryWith({ findMany: failing }).findAll();
    const one = await repositoryWith({ findUnique: () => Promise.reject('timeout') }).findById(
      row.id,
    );

    expect(all.isErr() && all.error.code).toBe('PERSISTENCE_ERROR');
    expect(one.isErr() && one.error.code).toBe('PERSISTENCE_ERROR');
  });
});
