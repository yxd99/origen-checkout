import { z } from 'zod';

import { phoneNumberSchema } from './common';

export const customerSchema = z.object({
  fullName: z.string().trim().min(3, 'Enter your full name').max(80, 'Name is too long'),
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email')),
  phoneNumber: phoneNumberSchema,
});

export type Customer = z.infer<typeof customerSchema>;
