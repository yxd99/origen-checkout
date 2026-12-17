import { config } from 'dotenv';
import { z } from 'zod';

const domain = z.string().regex(/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/, 'Must be a domain name');

const optionalUrl = z.union([z.literal(''), z.url({ protocol: /^https$/ })]).default('');

const envSchema = z.object({
  AVAILABILITY_ZONES: z
    .string()
    .transform((value) => value.split(',').map((zone) => zone.trim()))
    .pipe(z.array(z.string().regex(/^us-east-1[a-z]$/)).length(2)),
  CLOUDFRONT_PREFIX_LIST_ID: z.string().regex(/^pl-[0-9a-f]+$/),
  MACHINE_IMAGE_ID: z.string().regex(/^ami-[0-9a-f]+$/),
  WEB_DOMAIN: domain,
  API_DOMAIN: domain,
  CERTIFICATE_ARN: z.string().regex(/^arn:aws:acm:us-east-1:\d{12}:certificate\/.+$/),
  GATEWAY_BASE_URL: z.url({ protocol: /^https$/ }),
  PARAMETER_PATH: z
    .string()
    .regex(/^(?:\/[\w.-]+)+$/)
    .default('/payments/production'),
  API_SENTRY_DSN: optionalUrl,
  WEB_SENTRY_DSN: optionalUrl,
  SENTRY_RELEASE: z
    .string()
    .regex(/^[\w.-]*$/)
    .default(''),
  DEPLOY_REPOSITORY: z.string().regex(/^[\w.-]+@\d+\/[\w.-]+@\d+$/),
  BUDGET_ALERT_EMAIL: z.email(),
  MONTHLY_BUDGET_USD: z.coerce.number().positive().default(10),
});

export type InfraConfig = Readonly<z.infer<typeof envSchema>>;

export function loadConfig(source: Record<string, string | undefined>): InfraConfig {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues.map(
      (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid infrastructure configuration:\n${details.join('\n')}`);
  }
  return Object.freeze(result.data);
}

export function readConfig(): InfraConfig {
  config({ quiet: true });
  return loadConfig(process.env);
}

export const buildEnv = (overrides: Record<string, string>): NodeJS.ProcessEnv => ({
  ...process.env,
  ...overrides,
});
