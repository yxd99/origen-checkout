import { Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';

import type {
  Product as ProductRow,
  ProductVariant as VariantRow,
} from '../../../generated/prisma/client';
import type { PersistenceError } from '../../../shared/domain/domain-error';
import { persistenceError } from '../../../shared/domain/domain-error';
import { reportError } from '../../../shared/infrastructure/monitoring/monitoring';
import { AsyncResult } from '../../../shared/domain/result';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
import type { Product, ProductSelection, ProductVariant } from '../../domain/product';
import type { ProductRepository } from '../../domain/product.repository';

const optionsSchema = z.array(z.object({ name: z.string(), value: z.string() }));

const withVariants = { variants: { orderBy: { position: 'asc' } } } as const;

type ProductWithVariants = ProductRow & { variants: VariantRow[] };

export const toVariant = (row: VariantRow): ProductVariant => {
  const options = optionsSchema.safeParse(row.options);
  return {
    id: row.id,
    sku: row.sku,
    options: options.success ? options.data : [],
    priceInCents: row.priceInCents,
    stock: row.stock,
  };
};

export const toProduct = (row: ProductWithVariants): Product => ({
  id: row.id,
  slug: row.slug,
  name: row.name,
  description: row.description,
  imageUrl: row.imageUrl,
  currency: row.currency,
  variants: row.variants.map(toVariant),
});

@Injectable()
export class PrismaProductRepository implements ProductRepository {
  private readonly logger = new Logger(PrismaProductRepository.name);

  constructor(private readonly prisma: PrismaService) {}

  findAll(): AsyncResult<Product[], PersistenceError> {
    return AsyncResult.fromPromise(
      this.prisma.product.findMany({ orderBy: { name: 'asc' }, include: withVariants }),
      this.onError,
    ).map((rows) => rows.map(toProduct));
  }

  findById(id: string): AsyncResult<Product | null, PersistenceError> {
    return AsyncResult.fromPromise(
      this.prisma.product.findUnique({ where: { id }, include: withVariants }),
      this.onError,
    ).map((row) => (row ? toProduct(row) : null));
  }

  findVariant(variantId: string): AsyncResult<ProductSelection | null, PersistenceError> {
    return AsyncResult.fromPromise(
      this.prisma.productVariant.findUnique({
        where: { id: variantId },
        include: { product: { include: withVariants } },
      }),
      this.onError,
    ).map((row) => (row ? { product: toProduct(row.product), variant: toVariant(row) } : null));
  }

  private readonly onError = (cause: unknown): PersistenceError => {
    this.logger.error(cause instanceof Error ? cause.message : String(cause));
    reportError(cause);
    return persistenceError();
  };
}
