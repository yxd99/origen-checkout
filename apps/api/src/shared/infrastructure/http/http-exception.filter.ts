import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { STATUS_CODES } from 'node:http';

import { reportError } from '../monitoring/monitoring';
import type { ErrorBody } from './error-body';

interface HttpExceptionPayload {
  code?: string;
  message?: string | string[];
  details?: unknown;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const { originalUrl } = context.getRequest<Request>();

    const body =
      exception instanceof HttpException
        ? this.fromHttpException(exception, originalUrl)
        : this.fromUnknown(exception, originalUrl);

    response.status(body.statusCode).json(body);
  }

  private fromHttpException(exception: HttpException, path: string): ErrorBody {
    const statusCode = exception.getStatus();
    const payload = exception.getResponse();
    const {
      code,
      message = exception.message,
      details,
    }: HttpExceptionPayload = typeof payload === 'string' ? { message: payload } : payload;

    return {
      statusCode,
      error: STATUS_CODES[statusCode] ?? 'Error',
      ...(code === undefined ? {} : { code }),
      message: Array.isArray(message) ? message.join(', ') : message,
      ...(details === undefined ? {} : { details }),
      path,
      timestamp: new Date().toISOString(),
    };
  }

  private fromUnknown(exception: unknown, path: string): ErrorBody {
    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    reportError(exception);
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: 'Internal server error',
      path,
      timestamp: new Date().toISOString(),
    };
  }
}
