import { ApiProperty } from '@nestjs/swagger';

import type { Product, ProductVariant, VariantOption } from '../../domain/product';
import { fromPriceInCents, totalStock } from '../../domain/product';

export class VariantOptionResponse {
  @ApiProperty({ example: 'Presentación', description: 'What the option chooses' })
  name!: string;

  @ApiProperty({ example: '500 g', description: 'The chosen value' })
  value!: string;
}

export class ProductVariantResponse {
  @ApiProperty({ format: 'uuid', description: 'Send it as `variantId` to buy this variant' })
  id!: string;

  @ApiProperty({ example: 'cafe-sierra-nevada-500g-grano', description: 'Stock keeping unit' })
  sku!: string;

  @ApiProperty({
    type: VariantOptionResponse,
    isArray: true,
    description: 'Empty for products sold in a single presentation',
  })
  options!: VariantOption[];

  @ApiProperty({ type: 'integer', example: 4_800_000, description: 'Unit price in cents' })
  priceInCents!: number;

  @ApiProperty({ type: 'integer', example: 25, description: 'Units available' })
  stock!: number;

  static from(variant: ProductVariant): ProductVariantResponse {
    return Object.assign(new ProductVariantResponse(), variant);
  }
}

export class ProductResponse {
  @ApiProperty({ format: 'uuid', description: 'Product id' })
  id!: string;

  @ApiProperty({ example: 'cafe-sierra-nevada', description: 'Readable identifier' })
  slug!: string;

  @ApiProperty({ example: 'Café Sierra Nevada', description: 'Name shown in the store' })
  name!: string;

  @ApiProperty({
    example: 'Café de origen de la Sierra Nevada de Santa Marta.',
    description: 'Text shown in the store',
  })
  description!: string;

  @ApiProperty({
    example: '/images/products/cafe-sierra-nevada.webp',
    description: 'Photo path, relative to the store',
  })
  imageUrl!: string;

  @ApiProperty({ example: 'COP', description: 'ISO 4217 currency code' })
  currency!: string;

  @ApiProperty({
    type: 'integer',
    example: 2_600_000,
    description: 'Price of the cheapest variant, in cents',
  })
  fromPriceInCents!: number;

  @ApiProperty({ type: 'integer', example: 77, description: 'Units available across all variants' })
  totalStock!: number;

  @ApiProperty({
    type: ProductVariantResponse,
    isArray: true,
    description: 'What can be bought, each with its own price and stock',
  })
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
