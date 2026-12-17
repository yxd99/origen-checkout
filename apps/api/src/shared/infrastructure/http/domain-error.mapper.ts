import { HttpException, HttpStatus } from '@nestjs/common';

import type { DomainError } from '../../domain/domain-error';

const STATUS_BY_CODE: Record<string, HttpStatus> = {
  PRODUCT_NOT_FOUND: HttpStatus.NOT_FOUND,
  PRODUCT_VARIANT_NOT_FOUND: HttpStatus.NOT_FOUND,
  PERSISTENCE_ERROR: HttpStatus.SERVICE_UNAVAILABLE,
  TRANSACTION_NOT_FOUND: HttpStatus.NOT_FOUND,
  INSUFFICIENT_STOCK: HttpStatus.CONFLICT,
  MUNICIPALITY_NOT_FOUND: HttpStatus.UNPROCESSABLE_ENTITY,
  IDEMPOTENCY_CONFLICT: HttpStatus.CONFLICT,
  PAYMENT_REJECTED: HttpStatus.UNPROCESSABLE_ENTITY,
  PAYMENT_GATEWAY_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
};

export function toHttpException(error: DomainError): HttpException {
  const status = STATUS_BY_CODE[error.code] ?? HttpStatus.INTERNAL_SERVER_ERROR;
  return new HttpException({ code: error.code, message: error.message }, status);
}
