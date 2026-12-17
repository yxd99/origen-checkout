import type { ApiBodyOptions } from '@nestjs/swagger';
import type { CreateTransactionRequest } from '@repo/shared';
import { createTransactionSchema } from '@repo/shared';
import { z } from 'zod';

type JsonSchema = z.core.JSONSchema.BaseSchema;

export const EXAMPLE_VARIANT_ID = '01a2853b-9bf5-716e-93e5-77bde77052ea';

const PHONE = 'Colombian mobile or landline number, 10 digits';

const DESCRIPTIONS: Record<string, string> = {
  variantId: 'Variant to buy, from `GET /api/products`',
  quantity: 'Units to buy',
  customer: 'Who is buying',
  'customer.fullName': 'Full name',
  'customer.email': 'Email. It identifies the customer across purchases',
  'customer.phoneNumber': PHONE,
  delivery: 'Where to send the order',
  'delivery.addressLine1': 'Street address',
  'delivery.addressLine2': 'Apartment, building or any other detail',
  'delivery.municipalityCode': 'Five digit DIVIPOLA code of the city, such as `63001` for Armenia',
  'delivery.postalCode': 'Postal code, 6 digits',
  'delivery.phoneNumber': `${PHONE}, to coordinate the delivery`,
  payment: 'How to charge it',
  'payment.cardToken': 'Single-use card token the browser got from the gateway',
  'payment.installments': 'Number of monthly installments',
  'payment.acceptanceToken': '`acceptanceToken` from `GET /api/checkout/config`',
  'payment.personalDataAuthToken': '`personalDataAuthToken` from `GET /api/checkout/config`',
};

const EXAMPLE: CreateTransactionRequest = {
  variantId: EXAMPLE_VARIANT_ID,
  quantity: 1,
  customer: {
    fullName: 'Ana Gómez',
    email: 'ana@example.com',
    phoneNumber: '3001234567',
  },
  delivery: {
    addressLine1: 'Calle 10 # 5-20',
    addressLine2: 'Apartamento 301',
    municipalityCode: '63001',
    phoneNumber: '3001234567',
  },
  payment: {
    cardToken: 'tok_test_xxxxxxxxxxxxxxxx',
    installments: 1,
    acceptanceToken: 'eyJhbGciOiJIUzI1NiJ9.acceptance',
    personalDataAuthToken: 'eyJhbGciOiJIUzI1NiJ9.personal-data',
  },
};

function describeFields(schema: JsonSchema, path: string[] = []): JsonSchema {
  const description = DESCRIPTIONS[path.join('.')];
  return {
    ...schema,
    ...(description && { description }),
    ...(schema.properties && {
      properties: Object.fromEntries(
        Object.entries(schema.properties).map(([name, property]) => [
          name,
          describeFields(property as JsonSchema, [...path, name]),
        ]),
      ),
    }),
  };
}

export const createTransactionBody: ApiBodyOptions = {
  schema: describeFields(
    z.toJSONSchema(createTransactionSchema, { target: 'openapi-3.0', io: 'input' }),
  ) as object,
  examples: {
    order: { summary: 'One unit delivered to Armenia, Quindío', value: EXAMPLE },
  },
};
