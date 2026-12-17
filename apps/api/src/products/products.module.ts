import { Module } from '@nestjs/common';

import { GetProductUseCase } from './application/get-product.use-case.js';
import { ListProductsUseCase } from './application/list-products.use-case.js';
import type { ProductRepository } from './domain/product.repository.js';
import { PRODUCT_REPOSITORY } from './domain/product.repository.js';
import { ProductsController } from './infrastructure/http/products.controller.js';
import { PrismaProductRepository } from './infrastructure/persistence/prisma-product.repository.js';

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
