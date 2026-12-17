import { z } from 'zod';

export const phoneNumberSchema = z
  .string()
  .trim()
  .regex(/^(?:3\d{9}|60[1245678]\d{7})$/, 'Enter a 10 digit mobile or landline number');
