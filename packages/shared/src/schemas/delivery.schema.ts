import { z } from 'zod';

import { isMunicipalityCode } from '../locations/location';
import { phoneNumberSchema } from './common';

export const deliverySchema = z.object({
  addressLine1: z.string().trim().min(5, 'Address is too short').max(120, 'Address is too long'),
  addressLine2: z.string().trim().max(120, 'Address is too long').optional(),
  municipalityCode: z.string().trim().refine(isMunicipalityCode, 'Select a valid city'),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Postal code must be 6 digits')
    .optional(),
  phoneNumber: phoneNumberSchema,
});

export type Delivery = z.infer<typeof deliverySchema>;
