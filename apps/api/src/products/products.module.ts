import { Module } from '@nestjs/common';

import { GetProductUseCase } from './application/get-product.use-case';
import { ListProductsUseCase } from './application/list-products.use-case';
import type { ProductRepository } from './domain/product.repository';
import { PRODUCT_REPOSITORY } from './domain/product.repository';
import { ProductsController } from './infrastructure/http/products.controller';
import { PrismaProductRepository } from './infrastructure/persistence/prisma-product.repository';

@Module({
  controllers: [ProductsController],
  providers: [
    { provide: PRODUCT_REPOSITORY, useClass: PrismaProductRepository },
    {
      provide: ListProductsUseCase,
      useFactory: (products: ProductRepository) => new ListProductsUseCase(products),
      inject: [PRODUCT_REPOSITORY],
    },
    {
      provide: GetProductUseCase,
      useFactory: (products: ProductRepository) => new GetProductUseCase(products),
      inject: [PRODUCT_REPOSITORY],
    },
  ],
  exports: [PRODUCT_REPOSITORY],
})
export class ProductsModule {}
