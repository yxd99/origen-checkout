import { z } from 'zod';

export const phoneNumberSchema = z
  .string()
  .trim()
  .regex(/^3\d{9}$/, 'Enter a 10 digit mobile number');
