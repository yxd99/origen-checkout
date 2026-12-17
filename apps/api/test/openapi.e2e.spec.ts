import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { createTransactionSchema } from '@repo/shared';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

interface Schema {
  $ref?: string;
  type?: string;
  description?: string;
  example?: unknown;
  allOf?: Schema[];
  properties?: Record<string, Schema>;
}

interface Media {
  schema?: Schema;
  example?: unknown;
  examples?: Record<string, { value: { statusCode: number; code?: string } }>;
}

interface Operation {
  operationId: string;
  summary?: string;
  description?: string;
  tags?: string[];
  parameters?: { name: string; in: string; description?: string }[];
  requestBody?: { content: Record<string, Media> };
  responses: Record<string, { description: string; content?: Record<string, Media> }>;
}

const JSON_TYPE = 'application/json';

const undescribed = (schema: Schema, path: string): string[] =>
  Object.entries(schema.properties ?? {}).flatMap(([name, property]) => [
    ...(property.description ? [] : [`${path}.${name}`]),
    ...undescribed(property, `${path}.${name}`),
  ]);

describe('OpenAPI document (e2e)', () => {
  let app: INestApplication;
  let document: OpenAPIObject;
  let operations: Record<string, Operation>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    const response = await request(app.getHttpServer()).get('/docs-json').expect(200);
    document = response.body as OpenAPIObject;
    operations = Object.fromEntries(
      Object.entries(document.paths).flatMap(([path, item]) =>
        Object.entries(item).map(([method, operation]) => [
          `${method.toUpperCase()} ${path}`,
          operation as Operation,
        ]),
      ),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  const errorCodes = (operation: string, status: number): (string | undefined)[] =>
    Object.values(
      operations[operation]?.responses[status]?.content?.[JSON_TYPE]?.examples ?? {},
    ).map(({ value }) => value.code);

  it('introduces the API and groups every operation under a described tag', () => {
    expect(document.info.title).toBe('Origen API');
    expect(document.info.description).toContain('Idempotency-Key');
    expect(document.tags?.map(({ name }) => name)).toEqual([
      'Products',
      'Checkout',
      'Transactions',
      'Webhooks',
      'Health',
    ]);
    expect(document.tags?.every(({ description }) => Boolean(description))).toBe(true);

    const known = new Set(document.tags?.map(({ name }) => name));
    for (const { tags } of Object.values(operations)) {
      expect(tags).toHaveLength(1);
      expect(known).toContain(tags?.[0]);
    }
  });

  it('explains every operation, parameter and response', () => {
    expect(Object.values(operations).map(({ operationId }) => operationId)).toEqual(
      expect.arrayContaining([
        'listProducts',
        'getProduct',
        'getCheckoutConfig',
        'createTransaction',
        'getTransaction',
        'receivePaymentEvent',
        'checkHealth',
      ]),
    );
    for (const operation of Object.values(operations)) {
      expect(operation.summary).toBeTruthy();
      expect(operation.description).toBeTruthy();
      for (const parameter of operation.parameters ?? []) {
        expect(parameter.description).toBeTruthy();
      }
      for (const response of Object.values(operation.responses)) {
        expect(response.description).toBeTruthy();
        expect(response.content?.[JSON_TYPE]?.schema).toBeDefined();
      }
    }
  });

  it('documents each error with the shared body and matching examples', () => {
    for (const { responses } of Object.values(operations)) {
      for (const [status, { content }] of Object.entries(responses)) {
        if (Number(status) < 400) continue;
        const media = content?.[JSON_TYPE];
        expect(media?.schema?.$ref).toBe('#/components/schemas/ErrorBody');
        const examples = Object.values(media?.examples ?? {});
        expect(examples.length).toBeGreaterThan(0);
        for (const { value } of examples) expect(value.statusCode).toBe(Number(status));
      }
    }
    expect(errorCodes('GET /api/products/{id}', 404)).toEqual(['PRODUCT_NOT_FOUND']);
    expect(errorCodes('POST /api/transactions', 404)).toEqual(['PRODUCT_VARIANT_NOT_FOUND']);
    expect(errorCodes('POST /api/transactions', 409)).toEqual([
      'INSUFFICIENT_STOCK',
      'IDEMPOTENCY_CONFLICT',
    ]);
    expect(errorCodes('GET /api/transactions/{id}', 404)).toEqual(['TRANSACTION_NOT_FOUND']);
    expect(errorCodes('POST /api/webhooks/payments', 401)).toEqual(['INVALID_EVENT_SIGNATURE']);
  });

  it('describes every field', () => {
    const schemas = Object.entries(document.components?.schemas ?? {}) as [string, Schema][];
    const bodies = Object.entries(operations).flatMap(([name, { requestBody }]) =>
      requestBody ? [[name, requestBody.content[JSON_TYPE]?.schema ?? {}] as const] : [],
    );

    expect(bodies).toHaveLength(2);
    expect([...schemas, ...bodies].flatMap(([name, schema]) => undescribed(schema, name))).toEqual(
      [],
    );
  });

  it('offers a request example the API accepts', () => {
    const media = operations['POST /api/transactions']?.requestBody?.content[JSON_TYPE];
    const example = Object.values(media?.examples ?? {})[0]?.value;

    expect(createTransactionSchema.safeParse(example).error).toBeUndefined();
  });

  it('serves the interactive page with its own title', async () => {
    const page = await request(app.getHttpServer()).get('/docs').expect(200);

    expect(page.text).toContain('<title>Origen API</title>');
  });
});
