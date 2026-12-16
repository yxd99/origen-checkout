import { z } from 'zod';

/** Colombian mobile number: 10 digits starting with 3. */
export const phoneNumberSchema = z
  .string()
  .trim()
  .regex(/^3\d{9}$/, 'Enter a 10 digit mobile number');
