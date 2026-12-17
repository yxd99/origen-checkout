import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { CreateTransactionRequest } from '@repo/shared';
import { createTransactionSchema } from '@repo/shared';
import { z } from 'zod';

import {
  ApiErrors,
  DATA_STORE_DOWN,
  INVALID_ID,
  RATE_LIMITED,
} from '../../../shared/infrastructure/http/api-errors.decorator';
import { toHttpException } from '../../../shared/infrastructure/http/domain-error.mapper';
import { ZodValidationPipe } from '../../../shared/infrastructure/http/zod-validation.pipe';
import { productVariantNotFound } from '../../../products/domain/product.errors';
import { CreateTransactionUseCase } from '../../application/create-transaction.use-case';
import { GetCheckoutConfigUseCase } from '../../application/get-checkout-config.use-case';
import { ViewTransactionUseCase } from '../../application/view-transaction.use-case';
import {
  idempotencyConflict,
  insufficientStock,
  transactionNotFound,
} from '../../domain/checkout.errors';
import { paymentGatewayUnavailable } from '../../domain/payment-gateway';
import type { TransactionAccess } from '../../domain/transaction-access';
import { TRANSACTION_ACCESS } from '../../domain/transaction-access';
import { CheckoutConfigResponse } from './checkout-config.response';
import { createTransactionBody, EXAMPLE_VARIANT_ID } from './create-transaction.body';
import { CreatedTransactionResponse, TransactionResponse } from './transaction.response';
import { TRANSACTION_TOKEN_HEADER } from './transaction-token.header';

const NO_STORE = 'private, no-store';
const EXAMPLE_ID = '01a2854c-41c9-7798-9491-afa0568b21e4';
const IDEMPOTENCY_KEY_RULE = 'Idempotency-Key must have 8 to 64 letters, digits, - or _';

const idempotencyKeyPipe = new ZodValidationPipe(
  z
    .string()
    .regex(/^[\w-]{8,64}$/, IDEMPOTENCY_KEY_RULE)
    .optional(),
);

const throwHttp = (error: Parameters<typeof toHttpException>[0]): never => {
  throw toHttpException(error);
};

@Controller()
export class CheckoutController {
  constructor(
    private readonly getCheckoutConfig: GetCheckoutConfigUseCase,
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly viewTransaction: ViewTransactionUseCase,
    @Inject(TRANSACTION_ACCESS) private readonly access: TransactionAccess,
  ) {}

  @Get('checkout/config')
  @ApiTags('Checkout')
  @ApiOperation({
    operationId: 'getCheckoutConfig',
    summary: 'Get what a payment needs',
    description:
      'Returns the fees, the public key to tokenize the card and the documents the customer must accept. Ask for it before every payment: the acceptance tokens work only once.',
  })
  @ApiOkResponse({ type: CheckoutConfigResponse, description: 'The checkout configuration' })
  @ApiErrors('/api/checkout/config', RATE_LIMITED, {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'The payment gateway is not available. Try again later',
    examples: [paymentGatewayUnavailable()],
  })
  config(): Promise<CheckoutConfigResponse> {
    return this.getCheckoutConfig
      .execute()
      .match({ ok: CheckoutConfigResponse.from, err: throwHttp });
  }

  @Post('transactions')
  @ApiTags('Transactions')
  @ApiOperation({
    operationId: 'createTransaction',
    summary: 'Pay for an order',
    description: [
      'Reserves the stock, creates the transaction with its customer and delivery, and charges the card token.',
      'The answer is `201` even if the payment is declined: check `status`.',
      'While it is `PENDING`, ask for it again with `GET /api/transactions/{id}`.',
      'If the payment is not approved, the stock goes back on sale.',
    ].join(' '),
  })
  @ApiBody(createTransactionBody)
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description:
      'Unique value per payment attempt: 8 to 64 letters, digits, `-` or `_`. Repeating it returns the same transaction instead of charging again',
    schema: { type: 'string', example: 'order-7f3c9a21' },
  })
  @Header('Cache-Control', NO_STORE)
  @ApiCreatedResponse({
    type: CreatedTransactionResponse,
    description: `The transaction was created. Keep \`accessToken\`: reading it later requires it in the \`${TRANSACTION_TOKEN_HEADER}\` header`,
  })
  @ApiErrors(
    '/api/transactions',
    {
      status: HttpStatus.BAD_REQUEST,
      description: 'The body or the `Idempotency-Key` is not valid',
      examples: [
        {
          message: 'Validation failed',
          details: [
            { field: 'customer.email', message: 'Enter a valid email' },
            { field: 'delivery.municipalityCode', message: 'Select a valid city' },
          ],
        },
      ],
    },
    {
      status: HttpStatus.NOT_FOUND,
      description: 'There is no product variant with that id',
      examples: [productVariantNotFound(EXAMPLE_VARIANT_ID)],
    },
    {
      status: HttpStatus.CONFLICT,
      description: 'There is not enough stock, or the same attempt is still being processed',
      examples: [insufficientStock(EXAMPLE_VARIANT_ID), idempotencyConflict()],
    },
    RATE_LIMITED,
    DATA_STORE_DOWN,
  )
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
  @ApiTags('Transactions')
  @ApiOperation({
    operationId: 'getTransaction',
    summary: 'Get a transaction',
    description:
      'Returns a purchase to whoever holds its access token. If it is still `PENDING`, its status is checked with the gateway first.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Transaction id' })
  @Header('Cache-Control', NO_STORE)
  @ApiHeader({
    name: TRANSACTION_TOKEN_HEADER,
    required: true,
    description: 'The `accessToken` returned when the transaction was created',
  })
  @ApiOkResponse({ type: TransactionResponse, description: 'The transaction' })
  @ApiErrors(
    `/api/transactions/${EXAMPLE_ID}`,
    INVALID_ID,
    {
      status: HttpStatus.NOT_FOUND,
      description: 'There is no such transaction, or the access token is missing or wrong',
      examples: [transactionNotFound(EXAMPLE_ID)],
    },
    RATE_LIMITED,
    DATA_STORE_DOWN,
  )
  findOne(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers(TRANSACTION_TOKEN_HEADER.toLowerCase()) accessToken: string | undefined,
  ): Promise<TransactionResponse> {
    return this.viewTransaction
      .execute(id, accessToken)
      .match({ ok: TransactionResponse.from, err: throwHttp });
  }
}
