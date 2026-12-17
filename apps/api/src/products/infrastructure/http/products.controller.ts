import { Controller, Get, HttpStatus, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';

import {
  ApiErrors,
  DATA_STORE_DOWN,
  INVALID_ID,
  RATE_LIMITED,
} from '../../../shared/infrastructure/http/api-errors.decorator';
import { toHttpException } from '../../../shared/infrastructure/http/domain-error.mapper';
import { GetProductUseCase } from '../../application/get-product.use-case';
import { ListProductsUseCase } from '../../application/list-products.use-case';
import { productNotFound } from '../../domain/product.errors';
import { ProductResponse } from './product.response';

const EXAMPLE_ID = '01a2853b-9be8-716e-900b-15406593f800';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
  ) {}

  @Get()
  @ApiOperation({
    operationId: 'listProducts',
    summary: 'List the products',
    description:
      'Returns the whole catalog, with the price and stock of every variant. A variant `id` is what `POST /api/transactions` needs.',
  })
  @ApiOkResponse({ type: ProductResponse, isArray: true, description: 'The catalog' })
  @ApiErrors('/api/products', RATE_LIMITED, DATA_STORE_DOWN)
  list(): Promise<ProductResponse[]> {
    return this.listProducts.execute().match({
      ok: (products) => products.map(ProductResponse.from),
      err: (error) => {
        throw toHttpException(error);
      },
    });
  }

  @Get(':id')
  @ApiOperation({
    operationId: 'getProduct',
    summary: 'Get a product',
    description: 'Returns one product with the current price and stock of its variants.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Product id' })
  @ApiOkResponse({ type: ProductResponse, description: 'The product' })
  @ApiErrors(
    `/api/products/${EXAMPLE_ID}`,
    INVALID_ID,
    {
      status: HttpStatus.NOT_FOUND,
      description: 'There is no product with that id',
      examples: [productNotFound(EXAMPLE_ID)],
    },
    RATE_LIMITED,
    DATA_STORE_DOWN,
  )
  findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<ProductResponse> {
    return this.getProduct.execute(id).match({
      ok: ProductResponse.from,
      err: (error) => {
        throw toHttpException(error);
      },
    });
  }
}
