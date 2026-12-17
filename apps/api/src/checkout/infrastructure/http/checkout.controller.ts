import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiUnprocessableEntityResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { CreateTransactionRequest } from '@repo/shared';
import { createTransactionSchema } from '@repo/shared';
import { z } from 'zod';

import { toHttpException } from '../../../shared/infrastructure/http/domain-error.mapper';
import { ZodValidationPipe } from '../../../shared/infrastructure/http/zod-validation.pipe';
import { CreateTransactionUseCase } from '../../application/create-transaction.use-case';
import { GetCheckoutConfigUseCase } from '../../application/get-checkout-config.use-case';
import { GetTransactionUseCase } from '../../application/get-transaction.use-case';
import { CheckoutConfigResponse } from './checkout-config.response';
import { TransactionResponse } from './transaction.response';

const idempotencyKeyPipe = new ZodValidationPipe(
  z
    .string()
    .regex(/^[\w-]{8,64}$/, 'Idempotency-Key must have 8 to 64 letters, digits, - or _')
    .optional(),
);

const throwHttp = (error: Parameters<typeof toHttpException>[0]): never => {
  throw toHttpException(error);
};

@ApiTags('checkout')
@ApiServiceUnavailableResponse({ description: 'PERSISTENCE_ERROR or PAYMENT_GATEWAY_UNAVAILABLE' })
@Controller()
export class CheckoutController {
  constructor(
    private readonly getCheckoutConfig: GetCheckoutConfigUseCase,
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
  ) {}

  @Get('checkout/config')
  @ApiOkResponse({ type: CheckoutConfigResponse })
  config(): Promise<CheckoutConfigResponse> {
    return this.getCheckoutConfig
      .execute()
      .match({ ok: CheckoutConfigResponse.from, err: throwHttp });
  }

  @Post('transactions')
  @ApiBody({ schema: z.toJSONSchema(createTransactionSchema) as object })
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiCreatedResponse({ type: TransactionResponse })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiNotFoundResponse({ description: 'PRODUCT_VARIANT_NOT_FOUND' })
  @ApiConflictResponse({ description: 'INSUFFICIENT_STOCK' })
  @ApiUnprocessableEntityResponse({ description: 'MUNICIPALITY_NOT_FOUND' })
  create(
    @Body(new ZodValidationPipe(createTransactionSchema)) body: CreateTransactionRequest,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ): Promise<TransactionResponse> {
    return this.createTransaction
      .execute(body, idempotencyKeyPipe.transform(idempotencyKey))
      .match({ ok: TransactionResponse.from, err: throwHttp });
  }

  @Get('transactions/:id')
  @ApiOkResponse({ type: TransactionResponse })
  @ApiNotFoundResponse({ description: 'TRANSACTION_NOT_FOUND' })
  findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<TransactionResponse> {
    return this.getTransaction.execute(id).match({ ok: TransactionResponse.from, err: throwHttp });
  }
}
