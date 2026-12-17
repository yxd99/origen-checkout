import { randomUUID } from 'node:crypto';

import { getIsolationScope } from '@sentry/nestjs';
import type { NextFunction, Request, Response } from 'express';

export const REQUEST_ID_HEADER = 'X-Request-Id';

const VALID_REQUEST_ID = /^[\w-]{8,64}$/;

export function requestId(request: Request, response: Response, next: NextFunction): void {
  const incoming = request.get(REQUEST_ID_HEADER);
  const id = incoming && VALID_REQUEST_ID.test(incoming) ? incoming : randomUUID();
  request.headers[REQUEST_ID_HEADER.toLowerCase()] = id;
  response.setHeader(REQUEST_ID_HEADER, id);
  getIsolationScope().setTag('request_id', id);
  next();
}
