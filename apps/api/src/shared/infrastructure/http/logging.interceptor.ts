import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Injectable, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Observable } from 'rxjs';

import { REQUEST_ID_HEADER } from './request-id.middleware.js';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const startedAt = performance.now();

    response.once('finish', () => {
      const elapsed = Math.round(performance.now() - startedAt);
      const id = String(response.getHeader(REQUEST_ID_HEADER) ?? '-');
      this.logger.log(
        `${request.method} ${request.originalUrl} ${response.statusCode} ${elapsed}ms ${id}`,
      );
    });

    return next.handle();
  }
}
