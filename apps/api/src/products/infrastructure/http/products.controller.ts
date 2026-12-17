import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';

import { toHttpException } from '../../../shared/infrastructure/http/domain-error.mapper.js';
import { GetProductUseCase } from '../../application/get-product.use-case.js';
import { ListProductsUseCase } from '../../application/list-products.use-case.js';
import { ProductResponse } from './product.response.js';

@ApiTags('products')
@ApiServiceUnavailableResponse({ description: 'The data store is not available' })
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
  ) {}

  @Get()
  @ApiOkResponse({ type: ProductResponse, isArray: true })
  list(): Promise<ProductResponse[]> {
    return this.listProducts.execute().match({
      ok: (products) => products.map(ProductResponse.from),
      err: (error) => {
        throw toHttpException(error);
      },
    });
  }

  @Get(':id')
  @ApiOkResponse({ type: ProductResponse })
  @ApiNotFoundResponse({ description: 'PRODUCT_NOT_FOUND' })
  findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<ProductResponse> {
    return this.getProduct.execute(id).match({
      ok: ProductResponse.from,
      err: (error) => {
        throw toHttpException(error);
      },
    });
  }
}
