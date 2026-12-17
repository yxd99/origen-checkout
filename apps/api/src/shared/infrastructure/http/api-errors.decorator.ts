import { STATUS_CODES } from 'node:http';

import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';

import { persistenceError } from '../../domain/domain-error';
import type { ValidationDetail } from './error-body';
import { ErrorBody } from './error-body';

interface ErrorExample {
  code?: string;
  message: string;
  details?: ValidationDetail[];
}

interface ErrorCase {
  status: HttpStatus;
  description: string;
  examples: ErrorExample[];
}

const EXAMPLE_DATE = '2026-12-17T18:30:00.000Z';

export const INVALID_ID: ErrorCase = {
  status: HttpStatus.BAD_REQUEST,
  description: 'The id is not a UUID',
  examples: [{ message: 'Validation failed (uuid is expected)' }],
};

export const DATA_STORE_DOWN: ErrorCase = {
  status: HttpStatus.SERVICE_UNAVAILABLE,
  description: 'The data store is not available. Try again later',
  examples: [persistenceError()],
};

export const RATE_LIMITED: ErrorCase = {
  status: HttpStatus.TOO_MANY_REQUESTS,
  description: 'Too many requests from the same client. The `RateLimit` header says when to retry',
  examples: [{ message: 'Too many requests, please try again later' }],
};

export function ApiErrors(path: string, ...cases: ErrorCase[]): MethodDecorator {
  return applyDecorators(
    ApiExtraModels(ErrorBody),
    ...cases.map(({ status, description, examples }) =>
      ApiResponse({
        status,
        description,
        content: {
          'application/json': {
            schema: { $ref: getSchemaPath(ErrorBody) },
            examples: Object.fromEntries(
              examples.map(({ code, message, details }) => [
                code ?? message,
                {
                  value: {
                    statusCode: status,
                    error: STATUS_CODES[status],
                    ...(code && { code }),
                    message,
                    ...(details && { details }),
                    path,
                    timestamp: EXAMPLE_DATE,
                  },
                },
              ]),
            ),
          },
        },
      }),
    ),
  );
}
