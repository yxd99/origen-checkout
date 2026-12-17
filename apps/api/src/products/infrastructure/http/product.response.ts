import { ApiProperty } from '@nestjs/swagger';

import type { Product } from '../../domain/product.js';

export class ProductResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'cafe-sierra-nevada-500g' })
  slug!: string;

  @ApiProperty({ example: 'Café Sierra Nevada 500 g' })
  name!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ example: '/images/products/cafe-sierra-nevada-500g.webp' })
  imageUrl!: string;

  @ApiProperty({ example: 4_800_000, description: 'Unit price in cents' })
  priceInCents!: number;

  @ApiProperty({ example: 'COP' })
  currency!: string;

  @ApiProperty({ example: 25, description: 'Units available' })
  stock!: number;

  static from(product: Product): ProductResponse {
    return Object.assign(new ProductResponse(), product);
  }
}
