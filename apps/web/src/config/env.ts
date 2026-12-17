import { z } from 'zod';

z.config({ jitless: true });

const schema = z.object({
  VITE_API_URL: z.url(),
});

const parsed = schema.safeParse(import.meta.env);

if (!parsed.success) {
  throw new Error(`Invalid web environment: ${z.prettifyError(parsed.error)}`);
}

export const env = Object.freeze({ API_URL: parsed.data.VITE_API_URL.replace(/\/$/, '') });
