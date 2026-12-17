import { config } from 'dotenv';
import { z } from 'zod';

const booleanString = z.enum(['true', 'false']).transform((value) => value === 'true');

const originList = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.url()).min(1));

const optionalUrl = z
  .union([z.literal('').transform(() => undefined), z.url({ protocol: /^https$/ })])
  .optional();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z
    .url()
    .refine((url) => url.startsWith('postgresql://'), 'Must be a PostgreSQL URL'),
  CORS_ORIGINS: originList,
  THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60_000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(60),
  TRUSTED_PROXY_HOPS: z.coerce.number().int().nonnegative().default(0),
  SWAGGER_ENABLED: booleanString.default(true),
  SENTRY_DSN: optionalUrl,
  SENTRY_RELEASE: z
    .string()
    .transform((value) => value || undefined)
    .optional(),
  GATEWAY_BASE_URL: z.url(),
  GATEWAY_PUBLIC_KEY: z.string().startsWith('pub_'),
  GATEWAY_PRIVATE_KEY: z.string().startsWith('prv_'),
  GATEWAY_INTEGRITY_SECRET: z.string().min(1),
  GATEWAY_EVENTS_SECRET: z.string().min(1),
  TRANSACTION_ACCESS_SECRET: z.string().min(32),
  GATEWAY_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  BASE_FEE_IN_CENTS: z.coerce.number().int().nonnegative().default(200_000),
  DELIVERY_FEE_IN_CENTS: z.coerce.number().int().nonnegative().default(1_000_000),
  RECONCILE_INTERVAL_MS: z.coerce.number().int().nonnegative().default(60_000),
});

export type Env = Readonly<z.infer<typeof envSchema>>;

export class EnvValidationError extends Error {
  constructor(issues: z.core.$ZodIssue[]) {
    const details = issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
    super(`Invalid environment configuration:\n${details.join('\n')}`);
    this.name = 'EnvValidationError';
  }
}

export function loadEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new EnvValidationError(result.error.issues);
  }
  return Object.freeze(result.data);
}

config({ quiet: true });

export const env: Env = loadEnv(process.env);
