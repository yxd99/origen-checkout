import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from '@jest/globals';
import { z } from 'zod';

import { ZodValidationPipe } from '../zod-validation.pipe.js';

const schema = z.object({ email: z.email(), quantity: z.number().int().min(1) });
const pipe = new ZodValidationPipe(schema);

describe('ZodValidationPipe', () => {
  it('returns the parsed value when it is valid', () => {
    expect(pipe.transform({ email: 'yesid@example.com', quantity: 2 })).toEqual({
      email: 'yesid@example.com',
      quantity: 2,
    });
  });

  it('throws a BadRequestException with one detail per invalid field', () => {
    try {
      pipe.transform({ email: 'nope', quantity: 0 });
      throw new Error('expected the pipe to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      const response = (error as BadRequestException).getResponse() as {
        message: string;
        details: { field: string; message: string }[];
      };
      expect(response.message).toBe('Validation failed');
      expect(response.details.map((detail) => detail.field)).toEqual(['email', 'quantity']);
    }
  });
});
