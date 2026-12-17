import { EventEmitter } from 'node:events';

import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { describe, expect, it, jest } from '@jest/globals';
import { of } from 'rxjs';

import { LoggingInterceptor } from '../logging.interceptor.js';

describe('LoggingInterceptor', () => {
  it('logs method, url, status, duration and request id once the response is sent', () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const response = Object.assign(new EventEmitter(), {
      statusCode: 201,
      getHeader: () => 'req-12345678',
    });
    const request = { method: 'POST', originalUrl: '/api/transactions' };
    const context = {
      switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
    } as unknown as ExecutionContext;
    const next: CallHandler = { handle: () => of('done') };

    new LoggingInterceptor().intercept(context, next);
    expect(log).not.toHaveBeenCalled();
    response.emit('finish');

    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/^POST \/api\/transactions 201 \d+ms req-12345678$/),
    );
    log.mockRestore();
  });
});
