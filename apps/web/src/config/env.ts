import { z } from 'zod';

z.config({ jitless: true });

const schema = z.object({
  VITE_API_URL: z.url(),
  VITE_SENTRY_DSN: z
    .union([z.literal('').transform(() => undefined), z.url({ protocol: /^https$/ })])
    .optional(),
  VITE_SENTRY_RELEASE: z
    .string()
    .transform((value) => value || undefined)
    .optional(),
});

const parsed = schema.safeParse(import.meta.env);

if (!parsed.success) {
  throw new Error(`Invalid web environment: ${z.prettifyError(parsed.error)}`);
}

export const env = Object.freeze({
  API_URL: parsed.data.VITE_API_URL.replace(/\/$/, ''),
  SENTRY_DSN: parsed.data.VITE_SENTRY_DSN,
  SENTRY_RELEASE: parsed.data.VITE_SENTRY_RELEASE,
});
