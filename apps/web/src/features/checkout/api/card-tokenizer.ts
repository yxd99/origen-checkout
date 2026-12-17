import { z } from 'zod';

import type { CardDetails } from '../model/payment-form';

export interface TokenizationSettings {
  gatewayBaseUrl: string;
  publicKey: string;
}

export type TokenizationResult =
  { ok: true; token: string } | { ok: false; reason: 'rejected' | 'unavailable' };

const tokenResponse = z.object({ data: z.object({ id: z.string().startsWith('tok_') }) });

export async function tokenizeCard(
  { gatewayBaseUrl, publicKey }: TokenizationSettings,
  card: CardDetails,
): Promise<TokenizationResult> {
  try {
    const response = await fetch(`${gatewayBaseUrl.replace(/\/$/, '')}/tokens/cards`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${publicKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        number: card.number,
        cvc: card.cvc,
        exp_month: card.expMonth,
        exp_year: card.expYear,
        card_holder: card.holderName,
      }),
    });
    if (response.status >= 400 && response.status < 500) return { ok: false, reason: 'rejected' };
    if (!response.ok) return { ok: false, reason: 'unavailable' };
    const parsed = tokenResponse.safeParse(await response.json());
    return parsed.success
      ? { ok: true, token: parsed.data.data.id }
      : { ok: false, reason: 'unavailable' };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}
