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

/**
 * Allowlist of the variables the API reads. Anything not declared here is ignored,
 * and a missing or malformed required variable stops the process at startup.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  CORS_ORIGINS: originList,
  THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60_000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(60),
  SWAGGER_ENABLED: booleanString.default(true),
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
