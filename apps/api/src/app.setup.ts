import type { INestApplication } from '@nestjs/common';
import { HttpStatus } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Application } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';

import { TRANSACTION_TOKEN_HEADER } from './checkout/infrastructure/http/transaction-token.header';
import type { Env } from './config/env';
import { env } from './config/env';
import type { ErrorBody } from './shared/infrastructure/http/error-body';
import { HttpExceptionFilter } from './shared/infrastructure/http/http-exception.filter';
import { LoggingInterceptor } from './shared/infrastructure/http/logging.interceptor';
import { REQUEST_ID_HEADER, requestId } from './shared/infrastructure/http/request-id.middleware';

export const API_PREFIX = 'api';
const HEALTH_PATH = `/${API_PREFIX}/health`;

export function configureApp(app: INestApplication, config: Env = env): void {
  const http = app.getHttpAdapter().getInstance() as Application;
  http.set('trust proxy', config.TRUSTED_PROXY_HOPS);
  app.use(requestId);
  app.use(helmet());
  app.enableCors({
    origin: [...config.CORS_ORIGINS],
    methods: ['GET', 'POST', 'PATCH'],
    allowedHeaders: [
      'Content-Type',
      'Idempotency-Key',
      TRANSACTION_TOKEN_HEADER,
      REQUEST_ID_HEADER,
    ],
    exposedHeaders: [REQUEST_ID_HEADER],
    maxAge: 600,
  });
  app.use(
    rateLimit({
      windowMs: config.THROTTLE_TTL_MS,
      limit: config.THROTTLE_LIMIT,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      skip: (request) => request.path === HEALTH_PATH,
      handler: (request, response) => {
        const body: ErrorBody = {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          error: 'Too Many Requests',
          message: 'Too many requests, please try again later',
          path: request.originalUrl,
          timestamp: new Date().toISOString(),
        };
        response.status(HttpStatus.TOO_MANY_REQUESTS).json(body);
      },
    }),
  );
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor());

  if (config.SWAGGER_ENABLED) {
    const document = new DocumentBuilder()
      .setTitle('Payment Gateway API')
      .setDescription('Products, customers, transactions and deliveries for the card checkout')
      .setVersion('1.0')
      .build();
    SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, document));
  }
}
