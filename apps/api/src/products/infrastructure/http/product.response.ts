import { ApiProperty } from '@nestjs/swagger';

import type { Product, ProductVariant, VariantOption } from '../../domain/product';
import { fromPriceInCents, totalStock } from '../../domain/product';

export class VariantOptionResponse {
  @ApiProperty({ example: 'Presentación' })
  name!: string;

  @ApiProperty({ example: '500 g' })
  value!: string;
}

export class ProductVariantResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'cafe-sierra-nevada-500g-grano' })
  sku!: string;

  @ApiProperty({
    type: VariantOptionResponse,
    isArray: true,
    description: 'Empty for products sold in a single presentation',
  })
  options!: VariantOption[];

  @ApiProperty({ example: 4_800_000, description: 'Unit price in cents' })
  priceInCents!: number;

  @ApiProperty({ example: 25, description: 'Units available' })
  stock!: number;

  static from(variant: ProductVariant): ProductVariantResponse {
    return Object.assign(new ProductVariantResponse(), variant);
  }
}

export class ProductResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'cafe-sierra-nevada' })
  slug!: string;

  @ApiProperty({ example: 'Café Sierra Nevada' })
  name!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ example: '/images/products/cafe-sierra-nevada.webp' })
  imageUrl!: string;

  @ApiProperty({ example: 'COP' })
  currency!: string;

  @ApiProperty({ example: 2_600_000, description: 'Price of the cheapest variant, in cents' })
  fromPriceInCents!: number;

  @ApiProperty({ example: 77, description: 'Units available across all variants' })
  totalStock!: number;

  @ApiProperty({ type: ProductVariantResponse, isArray: true })
  variants!: ProductVariantResponse[];

  static from(product: Product): ProductResponse {
    return Object.assign(new ProductResponse(), {
      ...product,
      fromPriceInCents: fromPriceInCents(product),
      totalStock: totalStock(product),
      variants: product.variants.map(ProductVariantResponse.from),
    });
  }
}
