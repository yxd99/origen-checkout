import type { ArgumentsHost } from '@nestjs/common';
import { BadRequestException, HttpException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, jest } from '@jest/globals';

import type { ErrorBody } from './http-exception.filter.js';
import { HttpExceptionFilter } from './http-exception.filter.js';

function createHost() {
  const json = jest.fn((_body: ErrorBody) => undefined);
  const status = jest.fn((_code: number) => ({ json }));
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ originalUrl: '/api/products/123' }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('HttpExceptionFilter', () => {
  const filter = new HttpExceptionFilter();

  it('keeps the status and message of HTTP exceptions', () => {
    const { host, status, json } = createHost();

    filter.catch(new NotFoundException('Product not found'), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        error: 'Not Found',
        message: 'Product not found',
        path: '/api/products/123',
      }),
    );
  });

  it('forwards validation details', () => {
    const { host, json } = createHost();
    const details = [{ field: 'email', message: 'Invalid email' }];

    filter.catch(new BadRequestException({ message: 'Validation failed', details }), host);

    expect(json).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400, details }));
  });

  it('accepts string payloads and joins message lists', () => {
    const { host, json } = createHost();

    filter.catch(new HttpException('Stock changed', 409), host);
    filter.catch(new BadRequestException({ message: ['first', 'second'] }), host);

    expect(json.mock.calls[0]?.[0]).toMatchObject({ error: 'Conflict', message: 'Stock changed' });
    expect(json.mock.calls[1]?.[0]).toMatchObject({ message: 'first, second' });
    expect(json.mock.calls[1]?.[0]).not.toHaveProperty('details');
  });

  it('hides internal errors behind a generic 500', () => {
    const { host, status, json } = createHost();

    filter.catch(new Error('connection refused at 10.0.0.5'), host);
    filter.catch('unexpected', host);

    expect(status).toHaveBeenNthCalledWith(1, 500);
    expect(json).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ statusCode: 500, message: 'Internal server error' }),
    );
    expect(status).toHaveBeenNthCalledWith(2, 500);
  });
});
