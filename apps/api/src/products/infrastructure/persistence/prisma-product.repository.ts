import { Injectable, Logger } from '@nestjs/common';

import type { Product as ProductRow } from '../../../generated/prisma/client.js';
import type { PersistenceError } from '../../../shared/domain/domain-error.js';
import { persistenceError } from '../../../shared/domain/domain-error.js';
import { AsyncResult } from '../../../shared/domain/result.js';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service.js';
import type { Product } from '../../domain/product.js';
import type { ProductRepository } from '../../domain/product.repository.js';

export const toProduct = (row: ProductRow): Product => ({
  id: row.id,
  slug: row.slug,
  name: row.name,
  description: row.description,
  imageUrl: row.imageUrl,
  priceInCents: row.priceInCents,
  currency: row.currency,
  stock: row.stock,
});

@Injectable()
export class PrismaProductRepository implements ProductRepository {
  private readonly logger = new Logger(PrismaProductRepository.name);

  constructor(private readonly prisma: PrismaService) {}

  findAll(): AsyncResult<Product[], PersistenceError> {
    return AsyncResult.fromPromise(
      this.prisma.product.findMany({ orderBy: { name: 'asc' } }),
      this.onError,
    ).map((rows) => rows.map(toProduct));
  }

  findById(id: string): AsyncResult<Product | null, PersistenceError> {
    return AsyncResult.fromPromise(
      this.prisma.product.findUnique({ where: { id } }),
      this.onError,
    ).map((row) => (row ? toProduct(row) : null));
  }

  private readonly onError = (cause: unknown): PersistenceError => {
    this.logger.error(cause instanceof Error ? cause.message : String(cause));
    return persistenceError();
  };
}
