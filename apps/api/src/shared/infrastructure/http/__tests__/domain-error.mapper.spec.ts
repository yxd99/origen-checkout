import { HttpException } from '@nestjs/common';
import { describe, expect, it } from '@jest/globals';

import { toHttpException } from '../domain-error.mapper.js';

describe('toHttpException', () => {
  it.each([
    ['PRODUCT_NOT_FOUND', 404],
    ['PERSISTENCE_ERROR', 503],
    ['SOMETHING_NEW', 500],
  ])('maps %s to %i keeping the code', (code, status) => {
    const exception = toHttpException({ code, message: 'details' });

    expect(exception).toBeInstanceOf(HttpException);
    expect(exception.getStatus()).toBe(status);
    expect(exception.getResponse()).toEqual({ code, message: 'details' });
  });
});
