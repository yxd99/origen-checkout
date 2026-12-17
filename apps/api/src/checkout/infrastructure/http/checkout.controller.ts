import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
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
import { ViewTransactionUseCase } from '../../application/view-transaction.use-case';
import type { TransactionAccess } from '../../domain/transaction-access';
import { TRANSACTION_ACCESS } from '../../domain/transaction-access';
import { CheckoutConfigResponse } from './checkout-config.response';
import { CreatedTransactionResponse, TransactionResponse } from './transaction.response';
import { TRANSACTION_TOKEN_HEADER } from './transaction-token.header';

const NO_STORE = 'private, no-store';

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
    private readonly viewTransaction: ViewTransactionUseCase,
    @Inject(TRANSACTION_ACCESS) private readonly access: TransactionAccess,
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
  @Header('Cache-Control', NO_STORE)
  @ApiCreatedResponse({
    type: CreatedTransactionResponse,
    description: `Keep accessToken: GET /transactions/:id requires it in the ${TRANSACTION_TOKEN_HEADER} header`,
  })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiNotFoundResponse({ description: 'PRODUCT_VARIANT_NOT_FOUND' })
  @ApiConflictResponse({ description: 'INSUFFICIENT_STOCK' })
  @ApiUnprocessableEntityResponse({ description: 'MUNICIPALITY_NOT_FOUND' })
  create(
    @Body(new ZodValidationPipe(createTransactionSchema)) body: CreateTransactionRequest,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ): Promise<CreatedTransactionResponse> {
    return this.createTransaction
      .execute(body, idempotencyKeyPipe.transform(idempotencyKey))
      .match({
        ok: (transaction) =>
          CreatedTransactionResponse.withAccessToken(
            transaction,
            this.access.issue(transaction.id),
          ),
        err: throwHttp,
      });
  }

  @Get('transactions/:id')
  @Header('Cache-Control', NO_STORE)
  @ApiHeader({
    name: TRANSACTION_TOKEN_HEADER,
    required: true,
    description: 'accessToken returned when the transaction was created',
  })
  @ApiOkResponse({ type: TransactionResponse })
  @ApiNotFoundResponse({
    description: 'TRANSACTION_NOT_FOUND, also when the access token is missing or wrong',
  })
  findOne(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers(TRANSACTION_TOKEN_HEADER.toLowerCase()) accessToken: string | undefined,
  ): Promise<TransactionResponse> {
    return this.viewTransaction
      .execute(id, accessToken)
      .match({ ok: TransactionResponse.from, err: throwHttp });
  }
}
